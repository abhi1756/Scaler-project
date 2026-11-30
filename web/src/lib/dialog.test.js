import { describe, it, expect } from 'vitest';
import { parse } from './parser.js';
import { step, initialState } from './dialog.js';
import { demoData, addEntry, removeEntry } from './store.js';
import { totals, entriesFor } from './ledger.js';

const today = '2026-11-30';

// Plays a conversation against demo data, applying effects like the app does.
function talk(...lines) {
  let data = demoData(today);
  let state = initialState;
  let out;
  lines.forEach((line, i) => {
    out = step(state, parse(line, { today, employers: data.employers }), { data, today, now: 1000 + i });
    state = out.state;
    if (out.effect?.type === 'save') data = addEntry(data, out.effect.entry, out.effect.employer);
    if (out.effect?.type === 'remove') data = removeEntry(data, out.effect.id);
  });
  return { ...out, data };
}

const LOG = 'Aaj Sharma ji ki Sector 9 site pe pura din kaam kiya, 650 tay hua, 200 advance mila';
const due = (data, id) => totals(entriesFor(data, id)).due;

describe('demo data', () => {
  it('has 12 entries and the expected dues', () => {
    const data = demoData(today);
    expect(data.entries).toHaveLength(12);
    expect(due(data, 'sharma')).toBe(2450);
    expect(due(data, 'gupta')).toBe(900);
  });
});

describe('conversation', () => {
  it('reads the entry back, then saves on haan', () => {
    expect(talk(LOG).say.rom).toBe('Sharma ji, Sector 9, aaj poora din. ₹650 tay, ₹200 advance mila, ₹450 baaki. Sahi hai?');
    const done = talk(LOG, 'haan');
    expect(done.effect.type).toBe('save');
    expect(due(done.data, 'sharma')).toBe(2900);
  });
  it('offers the last rate when it is missing', () => {
    expect(talk('aaj Sharma ji ke yahan kaam kiya').say.rom).toContain('Pichhli baar ₹650');
    expect(talk('aaj Sharma ji ke yahan kaam kiya', 'haan').state.mode).toBe('confirm');
  });
  it('asks only for the missing employer', () => {
    const first = talk('aaj pura din kaam kiya 650');
    expect(first.state.mode).toBe('ask_employer');
    expect(talk('aaj pura din kaam kiya 650', 'Sharma ji').state.mode).toBe('confirm');
  });
  it('catches a misheard amount', () => {
    const odd = talk('aaj Sharma ji kaam kiya 6500 tay');
    expect(odd.say.rom).toBe('₹6,500 bola ya ₹650?');
    expect(talk('aaj Sharma ji kaam kiya 6500 tay', '650').state.draft.rate).toBe(650);
  });
  it('confirms a new employer, then asks the rate', () => {
    const lines = ['aaj Verma ji ke yahan kaam kiya'];
    expect(talk(...lines).state.mode).toBe('new_employer');
    expect(talk(...lines, 'haan').state.mode).toBe('ask_rate');
    const saved = talk(...lines, 'haan', 'saat sau', 'haan');
    expect(saved.data.employers).toHaveLength(3);
  });
  it('fixes one field after nahi', () => {
    const fixed = talk(LOG, 'nahi', '650 nahi 700');
    expect(fixed.state.draft).toMatchObject({ rate: 700, advance: 200, due: 500 });
    expect(talk(LOG, 'nahi', 'kal ka tha').state.draft.date).toBe('2026-11-29');
    expect(talk(LOG, 'nahi, aadha din tha').state.draft.dayType).toBe('half');
  });
  it('answers dues without creating an entry', () => {
    const out = talk('Sharma ji pe kitna baaki hai?');
    expect(out.say.rom).toContain('₹2,450 baaki hai');
    expect(out.effect).toBeUndefined();
  });
  it('keeps the draft when a question interrupts', () => {
    expect(talk(LOG, 'Sharma ji pe kitna baaki hai?', 'haan').effect.type).toBe('save');
  });
  it('undoes the last saved entry only after confirmation', () => {
    expect(talk(LOG, 'haan', 'pichhla wala hatao').state.mode).toBe('confirm_undo');
    expect(due(talk(LOG, 'haan', 'pichhla wala hatao', 'haan').data, 'sharma')).toBe(2450);
    expect(due(talk(LOG, 'haan', 'galti ho gayi', 'nahi').data, 'sharma')).toBe(2900);
  });
  it('settles all dues on "pura paisa mil gaya"', () => {
    const out = talk('Sharma ji ne pura paisa diya', 'haan');
    expect(due(out.data, 'sharma')).toBe(0);
  });
  it('offers buttons after two failures', () => {
    expect(talk('hello').say.rom).toContain('kaam likhwa rahe');
    expect(talk('hello', 'hello').fallback).toBe(true);
    expect(talk('', '').fallback).toBe(true);
  });
  it('opens the hisaab card', () => {
    expect(talk('Sharma ji ka hisaab banao').effect).toEqual({ type: 'hisaab', employerId: 'sharma' });
    expect(talk('hisaab banao', 'Gupta').effect.employerId).toBe('gupta');
  });
  it('works in Devanagari end to end', () => {
    const out = talk('आज शर्मा जी के यहां पूरा दिन काम किया', 'हां', 'हां');
    expect(out.effect.type).toBe('save');
  });
});
