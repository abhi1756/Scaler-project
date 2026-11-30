// Everything the app says. `hi` is spoken (Devanagari suits the Hindi voice);
// `rom` is the Roman subtitle shown under it.
import { rupees } from './ledger.js';
import { shortDate, addDays } from './dates.js';

const say = (hi, rom) => ({ hi, rom });

export const DAY = {
  full: { hi: 'पूरा दिन', rom: 'poora din', icon: '🧱' },
  half: { hi: 'आधा दिन', rom: 'aadha din', icon: '🌗' },
  overtime: { hi: 'ओवरटाइम', rom: 'overtime', icon: '🌙' },
  payment: { hi: 'पैसे मिले', rom: 'paise mile', icon: '💵' },
};

export function when(date, today) {
  if (date === today) return say('आज', 'aaj');
  if (date === addDays(today, -1)) return say('कल', 'kal');
  if (date === addDays(today, -2)) return say('परसों', 'parson');
  return say(shortDate(date), shortDate(date));
}

export const R = {
  greeting: (name) => say(`नमस्ते ${name}। आज का काम बोलने के लिए बटन दबाइए।`, `Namaste ${name}. Aaj ka kaam bolne ke liye button dabaiye.`),
  reminder: say('आज का काम बोला?', 'Aaj ka kaam bola?'),
  noise: say('आवाज़ साफ़ नहीं आई, एक बार फिर बोलिए।', 'Awaaz saaf nahi aayi, ek baar phir boliye.'),
  useButtons: say('कोई बात नहीं। नीचे बटन दबाइए या लिखिए।', 'Koi baat nahi. Neeche button dabaiye.'),
  unclear: say('आप काम लिखवा रहे हैं या हिसाब पूछ रहे हैं?', 'Aap kaam likhwa rahe hain ya hisaab pooch rahe hain?'),
  askEmployer: say('किसके यहाँ काम किया?', 'Kiske yahan kaam kiya?'),
  chooseEmployer: ([a, b]) => say(`${a.hi || a.name} या ${b.hi || b.name}?`, `${a.name} ya ${b.name}?`),
  newEmployer: (name) => say(`नया मालिक: ${name}। सही है?`, `Naya maalik: ${name}. Sahi hai?`),
  askRate: say('कितने रुपये तय हुए थे?', 'Kitne rupaye tay hue the?'),
  lastRate: (r) => say(`पिछली बार ${rupees(r)} था, वही लिखूँ?`, `Pichhli baar ${rupees(r)} tha, wahi likhun?`),
  askPaid: say('कितने रुपये मिले?', 'Kitne rupaye mile?'),
  sanity: (a, b) => say(`${rupees(a)} बोला या ${rupees(b)}?`, `${rupees(a)} bola ya ${rupees(b)}?`),
  fix: say('क्या गलत है? बोलिए।', 'Kya galat hai? Boliye.'),
  saved: say('लिख लिया।', 'Likh liya.'),
  cancelled: say('ठीक है, कुछ नहीं लिखा।', 'Theek hai, kuch nahi likha.'),
  nothingToUndo: say('हटाने के लिए कोई एंट्री नहीं है।', 'Hatane ke liye koi entry nahi hai.'),
  confirmUndo: (name, date, today) => say(`${name} की ${when(date, today).hi} वाली पिछली एंट्री हटाऊँ?`, `${name} ki ${when(date, today).rom} wali pichhli entry hataun?`),
  undone: say('पिछली एंट्री हटा दी।', 'Pichhli entry hata di.'),
  kept: say('ठीक है, एंट्री वैसी ही है।', 'Theek hai, entry waisi hi hai.'),
  whichHisaab: say('किसका हिसाब बनाऊँ?', 'Kiska hisaab banaun?'),
  hisaab: (e) => say(`${e.hi || e.name} का हिसाब तैयार है।`, `${e.name} ka hisaab taiyaar hai.`),
  unknownEmployer: (n) => say(`${n} का कोई हिसाब नहीं मिला।`, `${n} ka koi hisaab nahi mila.`),
};

export function confirmEntry(draft, today) {
  const hi = [draft.employer.hi || draft.employer.name];
  const rom = [draft.employer.name];
  if (draft.site) {
    hi.push(draft.site);
    rom.push(draft.site);
  }
  const day = when(draft.date, today);
  hi.push(`${day.hi} ${DAY[draft.dayType].hi}`);
  rom.push(`${day.rom} ${DAY[draft.dayType].rom}`);
  const moneyHi = [];
  const moneyRom = [];
  const part = (value, h, r) => {
    moneyHi.push(`${rupees(value)} ${h}`);
    moneyRom.push(`${rupees(value)} ${r}`);
  };
  if (draft.dayType !== 'payment') part(draft.rate, 'तय', 'tay');
  if (draft.paid) part(draft.paid, 'मिला', 'mila');
  if (draft.advance) part(draft.advance, 'एडवांस मिला', 'advance mila');
  if (draft.dayType !== 'payment' && draft.due > 0) part(draft.due, 'बाकी', 'baaki');
  return say(
    `${hi.join(', ')}। ${moneyHi.join(', ')}। सही है?`,
    `${rom.join(', ')}. ${moneyRom.join(', ')}. Sahi hai?`,
  );
}

const PERIOD = {
  all: say('', ''),
  month: say('इस महीने ', 'Is mahine '),
  week: say('इस हफ़्ते ', 'Is hafte '),
  lastweek: say('पिछले हफ़्ते ', 'Pichhle hafte '),
};

export function answer(type, period, employer, t) {
  const p = PERIOD[period];
  const fromHi = employer ? `${employer.hi || employer.name} के यहाँ ` : '';
  const fromRom = employer ? `${employer.name} ke yahan ` : '';
  if (type === 'days') return say(`${p.hi}${fromHi}आपने ${t.days} दिन काम किया।`, `${p.rom}${fromRom}aapne ${t.days} din kaam kiya.`);
  if (type === 'earned') return say(`${p.hi}${fromHi}आपकी कमाई ${rupees(t.earned)} है।`, `${p.rom}${fromRom}aapki kamai ${rupees(t.earned)} hai.`);
  if (type === 'paid') return say(`${p.hi}${fromHi}आपको ${rupees(t.received)} मिले।`, `${p.rom}${fromRom}aapko ${rupees(t.received)} mile.`);
  const onHi = employer ? `${employer.hi || employer.name} पर ` : 'कुल ';
  const onRom = employer ? `${employer.name} pe ` : 'Kul ';
  const money = t.due >= 0
    ? say(`${rupees(t.due)} बाकी है।`, `${rupees(t.due)} baaki hai.`)
    : say(`${rupees(-t.due)} आपको ज़्यादा मिले हैं।`, `${rupees(-t.due)} aapko zyada mile hain.`);
  return say(
    `${p.hi}${onHi}${money.hi} आपने ${t.days} दिन काम किया।`,
    `${p.rom}${onRom}${money.rom} Aapne ${t.days} din kaam kiya.`,
  );
}
