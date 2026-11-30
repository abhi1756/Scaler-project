// Rule-based parser for Hindi / Hinglish wage sentences. Needs no network or key.
import { normalize, tokenize } from './numbers.js';
import { HONORIFICS, matchEmployer } from './match.js';
import { addDays, weekday } from './dates.js';

const words = (list) => new Set(list.split(' ').map(normalize));

const W = {
  yes: words('haan haa han ha yes ok okay sahi theek thik bilkul हां हा सही ठीक बिल्कुल यस ओके'),
  no: words('nahi nahin nai na no galat नहीं नही ना गलत नो'),
  filler: words('hai hain ho ji bhai bolo kar karo do likho likh lo hi to toh haan है हैं हो जी भाई बोलो कर करो दो लिखो लिख लो ही तो हां'),
  cancel: words('cancel रहने कैंसल rehne chhodo छोडो'),
  question: words('kitna kitne kitni कितना कितने कितनी'),
  daysQ: words('din दिन days'),
  paidQ: words('mila mile mili मिला मिले मिली'),
  earnedQ: words('kamaya kamaye kamai कमाया कमाए कमाई'),
  dueQ: words('baaki baki bakaya udhar बाकी बकाया उधार'),
  advance: words('advance adwance edvans peshgi एडवांस अडवांस पेशगी'),
  paid: words('mila mile mili milaa milal milyo diya diye diyo paid received मिला मिले मिली मिलल मिल्यो दिया दिए दिये'),
  rate: words('tay tai rate dihadi dihaadi mazdoori majduri rozana fix तय रेट दिहाड़ी मजदूरी रोजाना'),
  work: words('kaam kam kiya kia work duty kailin karyo काम किया ड्यूटी कइलीं कइनी कर्यो करियो'),
  half: words('aadha adha half hap आधा हाफ'),
  overtime: words('overtime ओवरटाइम'),
  full: words('pura poora full फुल पूरा'),
  money: words('paisa paise payment rupaye rupay पैसा पैसे पेमेंट रुपये रुपए रुपया'),
  notMoney: words('din दिन baje बजे ghante ghanta घंटे घंटा tarikh तारीख days'),
  today: words('aaj today आज'),
  yesterday: words('kal yesterday काल्ह कल'),
  dayBefore: words('parso parson परसों परसो'),
  month: words('mahine mahina month महीने महीना'),
  week: words('hafte hafta week हफ्ते हफ्ता सप्ताह'),
  last: words('pichhle pichle pichhla pichla last पिछले पिछला'),
  sector: words('sector सेक्टर'),
  notName: words('haan han ha nahi aaj kal parson ke ka ki ko ne se pe par mera unka हां नहीं आज कल परसों के का की को ने से पे पर मेरा उनका और aur'),
};

const WEEKDAYS = [
  'sunday ravivar itwar रविवार इतवार', 'monday somvar somwar सोमवार', 'tuesday mangalvar mangalwar मंगलवार',
  'wednesday budhvar budhwar बुधवार', 'thursday guruvar guruwar गुरुवार', 'friday shukravar shukrawar शुक्रवार',
  'saturday shanivar shaniwar शनिवार',
].map(words);

const has = (tokens, set) => tokens.some((t) => set.has(t));
const isNum = (t) => /^\d+$/.test(t);

function findDate(tokens, today) {
  if (has(tokens, W.today)) return addDays(today, 0);
  if (has(tokens, W.dayBefore)) return addDays(today, -2);
  if (has(tokens, W.yesterday)) return addDays(today, -1);
  const day = WEEKDAYS.findIndex((set) => has(tokens, set));
  if (day >= 0) return addDays(today, -((weekday(today) - day + 7) % 7));
  return null;
}

// Pulls "Sector 9" out of the tokens so the 9 is never read as money.
function takeSite(tokens) {
  const i = tokens.findIndex((t, k) => W.sector.has(t) && isNum(tokens[k + 1] || ''));
  if (i < 0) return { site: null, rest: tokens };
  return { site: `Sector ${tokens[i + 1]}`, rest: [...tokens.slice(0, i), ...tokens.slice(i + 2)] };
}

const TITLE = { ji: 'ji', 'जी': 'जी' };
const capital = (w) => w.charAt(0).toUpperCase() + w.slice(1);

export function findEmployerName(tokens, employers = []) {
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (HONORIFICS.has(t) && i > 0) {
      const prev = tokens[i - 1];
      if (!isNum(prev) && !W.notName.has(prev) && !W.yes.has(prev) && !HONORIFICS.has(prev)) {
        return `${capital(prev)} ${TITLE[t] || capital(t)}`;
      }
    }
    const joined = t.match(/^(.{3,}?)(ji|जी)$/u); // "sharmaji", "शर्माजी"
    if (joined && !t.startsWith('सब')) return `${capital(joined[1])} ${joined[2]}`;
  }
  // A known name said without a title, e.g. "Gupta ke yahan".
  const known = tokens.find((t) => !isNum(t) && t.length >= 4 && matchEmployer(t, employers).match);
  return known ? capital(known) : null;
}

// Decides whether each number is the daily rate, money paid, or an advance.
function findMoney(tokens) {
  const result = { agreed_rate: null, amount_paid: null, advance: null };
  const kindOf = (t) => (W.advance.has(t) ? 'advance' : W.rate.has(t) ? 'rate' : W.paid.has(t) ? 'paid' : null);
  const spots = tokens
    .map((t, i) => ({ value: Number(t), i }))
    .filter((s) => isNum(tokens[s.i]) && !W.notMoney.has(tokens[s.i + 1]));
  const unlabelled = [];

  spots.forEach((spot, n) => {
    const nextAt = spots[n + 1]?.i ?? tokens.length;
    const prevAt = spots[n - 1]?.i ?? -1;
    let kind = null;
    for (let j = spot.i + 1; j < Math.min(nextAt, spot.i + 4) && !kind; j += 1) {
      const found = kindOf(tokens[j]);
      // A label right before the next number belongs to that number ("... advance 200").
      const belongsToNext = j === nextAt - 1 && nextAt < tokens.length && j > spot.i + 1;
      if (found && !belongsToNext) kind = found;
    }
    for (let j = spot.i - 1; j > Math.max(prevAt, spot.i - 3) && !kind; j -= 1) {
      const found = kindOf(tokens[j]);
      if (found) kind = found;
    }
    const key = kind === 'rate' ? 'agreed_rate' : kind === 'paid' ? 'amount_paid' : kind === 'advance' ? 'advance' : null;
    if (key && result[key] === null) result[key] = spot.value;
    else if (!key && spot.value >= 50) unlabelled.push(spot.value);
  });

  for (const value of unlabelled) {
    if (result.agreed_rate === null) result.agreed_rate = value;
    else if (result.amount_paid === null) result.amount_paid = value;
  }
  return result;
}

function findDayType(tokens, text) {
  if (has(tokens, W.overtime) || /over time|ओवर टाइम/.test(text)) return 'overtime';
  if (has(tokens, W.half)) return 'half';
  const full = tokens.findIndex((t) => W.full.has(t));
  if (full >= 0 && !W.money.has(tokens[full + 1])) return 'full';
  return null;
}

function intentOf(tokens, text) {
  if (!tokens.length) return 'unclear';
  if (/galti ho ga|गलती हो ग|undo|अनडू/.test(text) || (/(pichh?la|last|पिछला|पिछली|लास्ट).*(hata|delete|mita|हटा|मिटा|डिलीट)/.test(text))) return 'undo';
  if (/(hisaab|hisab|हिसाब).*(banao|bana do|bhejo|dikhao|बनाओ|बना दो|भेजो|दिखाओ)/.test(text)) return 'hisaab';
  if (has(tokens, W.question) || /how (much|many)/.test(text)) return 'question';
  if (has(tokens, W.cancel)) return 'cancel';
  const short = tokens.length <= 4 && !tokens.some(isNum);
  const onlyYesNo = tokens.every((t) => W.yes.has(t) || W.no.has(t) || W.filler.has(t));
  if (short && onlyYesNo) {
    if (has(tokens, W.no)) return 'deny';
    if (has(tokens, W.yes)) return 'confirm';
  }
  const logSignal = tokens.some(isNum) || has(tokens, W.work) || has(tokens, W.paid)
    || has(tokens, W.half) || has(tokens, W.overtime) || has(tokens, W.advance);
  return logSignal ? 'log' : 'unclear';
}

export function parse(input, { today, employers = [] }) {
  const all = tokenize(input);
  const text = all.join(' ');
  const { site, rest } = takeSite(all);
  const intent = intentOf(rest, text);
  const money = findMoney(rest);
  const paidFull = has(rest, W.money) && has(rest, W.full) && money.amount_paid === null;
  let dayType = findDayType(rest, text);
  if (!dayType && has(rest, W.work)) dayType = 'full';
  const gotMoney = has(rest, W.paid) || has(rest, W.advance);
  if (!dayType && gotMoney && money.agreed_rate === null) dayType = 'payment';

  let questionType = 'due';
  if (has(rest, W.daysQ)) questionType = 'days';
  else if (has(rest, W.earnedQ)) questionType = 'earned';
  else if (has(rest, W.paidQ) && !has(rest, W.dueQ)) questionType = 'paid';
  let period = 'all';
  if (has(rest, W.month)) period = 'month';
  else if (has(rest, W.week)) period = has(rest, W.last) ? 'lastweek' : 'week';

  // "650 nahi 700" corrects an earlier value.
  let swap = null;
  const at = rest.findIndex((t, i) => W.no.has(t) && isNum(rest[i - 1] || '') && rest.slice(i + 1).some(isNum));
  if (at > 0) swap = { from: Number(rest[at - 1]), to: Number(rest.slice(at + 1).find(isNum)) };

  return {
    intent,
    date: findDate(rest, today),
    employer_name: findEmployerName(rest, employers),
    site,
    day_type: dayType,
    ...money,
    paid_full: paidFull,
    question_type: questionType,
    period,
    swap,
    numbers: rest.filter(isNum).map(Number),
    raw: String(input || '').trim(),
  };
}
