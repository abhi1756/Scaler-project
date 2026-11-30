// The voice conversation as a pure state machine: step(state, parsed, ctx)
// returns the next state, what to say, and an optional effect for the app.
import { matchEmployer, HONORIFICS } from './match.js';
import { normalize } from './numbers.js';
import { totals, inPeriod, entriesFor, lastRate, usualRate, suspiciousRate, entryDue } from './ledger.js';
import { lastSaved } from './store.js';
import { R, confirmEntry, answer } from './replies.js';

export const MAX_FAILS = 2;
export const initialState = { mode: 'idle', draft: null, fails: 0 };

// `listen` tells the app to reopen the mic after speaking (hands-free reply).
const reply = (state, say, extra = {}) => ({ state, say, listen: state.mode !== 'idle', ...extra });
const idle = (say, extra) => reply({ ...initialState }, say, extra);
const ask = (mode, draft, say, extra) => reply({ mode, draft, fails: 0 }, say, extra);

export function fail(state, message = R.noise) {
  const fails = state.fails + 1;
  if (fails >= MAX_FAILS) {
    return { state: { ...state, fails }, say: R.useButtons, listen: false, fallback: true };
  }
  return { state: { ...state, fails }, say: message, listen: true };
}

const newEmployer = (name) => ({ id: `emp-${normalize(name).replace(/\s+/g, '-')}`, name, hi: name, site: '' });

function resolveEmployer(spoken, data) {
  const found = matchEmployer(spoken, data.employers);
  if (found.match) return { employer: found.match, options: null, isNew: false };
  if (found.options) return { employer: null, options: found.options, isNew: false };
  return { employer: newEmployer(spoken), options: null, isNew: true };
}

// Copies whatever the latest utterance contained onto the draft.
function merge(draft, parsed, data) {
  const next = { ...draft };
  if (parsed.employer_name) Object.assign(next, resolveEmployer(parsed.employer_name, data), { newOk: false });
  if (parsed.date) next.date = parsed.date;
  if (parsed.site) next.site = parsed.site;
  if (parsed.day_type) next.dayType = parsed.day_type;
  if (parsed.agreed_rate !== null) Object.assign(next, { rate: parsed.agreed_rate, rateOk: false });
  if (parsed.amount_paid !== null) next.paid = parsed.amount_paid;
  if (parsed.advance !== null) next.advance = parsed.advance;
  if (parsed.paid_full) next.paidFull = true;
  return next;
}

// Asks for the first thing that is missing or doubtful; otherwise confirms.
function advance(draft, ctx) {
  const d = { ...draft };
  if (d.options) return ask('choose_employer', d, R.chooseEmployer(d.options));
  if (!d.employer) return ask('ask_employer', d, R.askEmployer);
  if (d.isNew && !d.newOk) return ask('new_employer', d, R.newEmployer(d.employer.name));
  d.dayType ||= 'full';
  if (d.dayType !== 'payment' && !d.rate) {
    const previous = lastRate(ctx.data, d.employer.id);
    if (previous) return ask('last_rate', { ...d, suggestion: previous }, R.lastRate(previous));
    return ask('ask_rate', d, R.askRate);
  }
  if (d.dayType === 'payment' && !d.paid && !d.advance && !d.paidFull) return ask('ask_paid', d, R.askPaid);
  if (d.dayType !== 'payment' && !d.rateOk) {
    const alternative = suspiciousRate(d.rate, usualRate(ctx.data, d.employer.id));
    if (alternative) return ask('sanity', { ...d, suggestion: alternative }, R.sanity(d.rate, alternative));
  }
  if (d.paidFull) {
    const owed = totals(entriesFor(ctx.data, d.employer.id)).due;
    const today = entryDue({ ...d, paid: 0, advance: d.advance || 0 });
    d.paid = Math.max(0, d.dayType === 'payment' ? owed - (d.advance || 0) : today);
  }
  d.site ||= d.employer.site || '';
  d.paid ||= 0;
  d.advance ||= 0;
  if (d.dayType === 'payment') d.rate = 0;
  d.due = entryDue(d);
  return ask('confirm', d, confirmEntry(d, ctx.today));
}

function startLog(parsed, ctx) {
  const blank = {
    date: ctx.today, employer: null, options: null, isNew: false, newOk: false, site: '',
    dayType: null, rate: null, rateOk: false, paid: null, advance: null, paidFull: false,
    transcript: parsed.raw,
  };
  return advance(merge(blank, parsed, ctx.data), ctx);
}

function answerQuestion(parsed, ctx, state) {
  let employer = null;
  if (parsed.employer_name) {
    const found = matchEmployer(parsed.employer_name, ctx.data.employers);
    employer = found.match || found.options?.[0] || null;
    if (!employer) return reply(state, R.unknownEmployer(parsed.employer_name));
  }
  const rows = entriesFor(ctx.data, employer?.id).filter((e) => inPeriod(e.date, parsed.period, ctx.today));
  // A question does not discard an entry that is waiting to be confirmed.
  return reply({ ...state, fails: 0 }, answer(parsed.question_type, parsed.period, employer, totals(rows)), { listen: false });
}

function makeEntry(d, now) {
  return {
    id: `e-${now}`, employerId: d.employer.id, date: d.date, dayType: d.dayType, rate: d.rate,
    paid: d.paid, advance: d.advance, site: d.site, transcript: d.transcript, createdAt: now,
  };
}

function hisaab(parsed, ctx) {
  const found = parsed.employer_name ? matchEmployer(parsed.employer_name, ctx.data.employers) : {};
  const employer = found.match || found.options?.[0];
  if (!employer) return ask('which_hisaab', null, R.whichHisaab);
  return idle(R.hisaab(employer), { effect: { type: 'hisaab', employerId: employer.id } });
}

// A bare name such as "Verma" is accepted when we have just asked for it.
function bareName(parsed) {
  if (parsed.employer_name) return parsed.employer_name;
  const text = parsed.raw.replace(/[.,!?।]/g, '').trim();
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 3 || /\d/.test(text)) return null;
  return words.some((w) => HONORIFICS.has(normalize(w))) ? text : `${text} ji`;
}

export function step(state, parsed, ctx) {
  const { mode, draft } = state;
  const yes = parsed.intent === 'confirm';
  const no = parsed.intent === 'deny';
  const number = parsed.numbers[0];

  if (!parsed.raw) return fail(state);
  if (parsed.intent === 'cancel') return idle(R.cancelled);
  if (parsed.intent === 'question') return answerQuestion(parsed, ctx, state);

  if (mode === 'confirm_undo') {
    if (yes) return idle(R.undone, { effect: { type: 'remove', id: draft.id } });
    if (no) return idle(R.kept);
    return fail(state);
  }
  if (parsed.intent === 'undo') {
    // While an entry is unsaved, "undo" just throws the draft away.
    if (draft?.employer) return idle(R.cancelled);
    const last = lastSaved(ctx.data);
    if (!last) return idle(R.nothingToUndo);
    const employer = ctx.data.employers.find((e) => e.id === last.employerId);
    return ask('confirm_undo', { id: last.id }, R.confirmUndo(employer.name, last.date, ctx.today));
  }
  if (parsed.intent === 'hisaab') return hisaab(parsed, ctx);

  switch (mode) {
    case 'idle':
      if (parsed.intent === 'log') return startLog(parsed, ctx);
      // A name alone is most likely the start of an entry.
      return fail(state, R.unclear);

    case 'which_hisaab': {
      const name = bareName(parsed);
      return name ? hisaab({ ...parsed, employer_name: name }, ctx) : fail(state);
    }

    case 'ask_employer': {
      const name = bareName(parsed);
      if (!name) return fail(state);
      return advance({ ...draft, ...resolveEmployer(name, ctx.data) }, ctx);
    }

    case 'choose_employer': {
      const found = matchEmployer(bareName(parsed) || '', draft.options);
      if (!found.match) return fail(state, R.chooseEmployer(draft.options));
      return advance({ ...draft, employer: found.match, options: null }, ctx);
    }

    case 'new_employer':
      if (yes) return advance({ ...draft, newOk: true }, ctx);
      if (no) return advance({ ...draft, employer: null, isNew: false }, ctx);
      if (parsed.employer_name) return advance(merge(draft, parsed, ctx.data), ctx);
      return fail(state);

    case 'last_rate':
      if (number) return advance({ ...draft, rate: number }, ctx);
      if (yes) return advance({ ...draft, rate: draft.suggestion, rateOk: true }, ctx);
      if (no) return ask('ask_rate', draft, R.askRate);
      return fail(state);

    case 'ask_rate':
      return number ? advance({ ...draft, rate: number }, ctx) : fail(state, R.askRate);

    case 'ask_paid':
      return number ? advance({ ...draft, paid: number }, ctx) : fail(state, R.askPaid);

    case 'sanity':
      // Either amount, said or tapped, settles the doubt.
      if (number) return advance({ ...draft, rate: number, rateOk: true }, ctx);
      return fail(state, R.sanity(draft.rate, draft.suggestion));

    case 'confirm':
    case 'fix': {
      if (yes && mode === 'confirm') {
        return idle(R.saved, { effect: { type: 'save', entry: makeEntry(draft, ctx.now), employer: draft.employer } });
      }
      if (no) return ask('fix', draft, R.fix);
      if (parsed.swap) {
        const field = ['rate', 'paid', 'advance'].find((f) => draft[f] === parsed.swap.from) || 'rate';
        return advance({ ...draft, [field]: parsed.swap.to, rateOk: false }, ctx);
      }
      const hasChange = parsed.employer_name || parsed.date || parsed.day_type || parsed.site
        || parsed.agreed_rate !== null || parsed.amount_paid !== null || parsed.advance !== null;
      if (!hasChange) return fail(state, mode === 'fix' ? R.fix : R.noise);
      const change = { ...parsed };
      // "mila" alone must not turn a work day into a payment-only entry.
      if (change.day_type === 'payment') change.day_type = null;
      return advance(merge(draft, change, ctx.data), ctx);
    }

    default:
      return idle(R.unclear);
  }
}
