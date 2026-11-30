// Turns spoken Hindi / Hinglish / English number words into digits.
// "saade chhe sau" -> 650, "डेढ़ सौ" -> 150, "six fifty" -> 650.

export function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/़/g, '') // drop nukta: हज़ार -> हजार
    .normalize('NFC')
    .replace(/ँ/g, 'ं') // chandrabindu -> anusvara: हाँ -> हां
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/₹\s*/g, ' ')
    .replace(/(\d)(?=[^\d\s.])/g, '$1 ')
    .toLowerCase()
    .replace(/[.,!?।|"'()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const WORDS = {};
const add = (value, list) => {
  for (const word of list.split(' ')) WORDS[normalize(word)] = value;
};
add(1, 'ek one एक');
add(2, 'do two दो');
add(3, 'teen tin three तीन');
add(4, 'char chaar four चार');
add(5, 'paanch panch five पांच पाँच');
add(6, 'chhe chhah chah cheh six छह छः छे');
add(7, 'saat seven सात');
add(8, 'aath eight आठ');
add(9, 'nau nine नौ');
add(10, 'das dus ten दस');
add(11, 'gyarah eleven ग्यारह');
add(12, 'barah baarah twelve बारह');
add(13, 'terah thirteen तेरह');
add(14, 'chaudah fourteen चौदह');
add(15, 'pandrah fifteen पंद्रह पन्द्रह');
add(16, 'solah sixteen सोलह');
add(17, 'satrah seventeen सत्रह');
add(18, 'atharah eighteen अठारह');
add(19, 'unnees nineteen उन्नीस');
add(20, 'bees bis twenty बीस');
add(25, 'pachees pachis पच्चीस');
add(30, 'tees thirty तीस');
add(35, 'paintees पैंतीस');
add(40, 'chalis chaalees forty चालीस');
add(45, 'paintalis पैंतालीस');
add(50, 'pachas pachaas fifty पचास');
add(55, 'pachpan पचपन');
add(60, 'sixty साठ');
add(65, 'painsath पैंसठ');
add(70, 'sattar seventy सत्तर');
add(75, 'pachhattar pachattar पचहत्तर');
add(80, 'assi eighty अस्सी');
add(85, 'pachasi पचासी');
add(90, 'nabbe ninety नब्बे');
add(95, 'pachanve पचानवे');

const wordSet = (list) => new Set(list.split(' ').map(normalize));
const HUNDRED = wordSet('sau so_ hundred सौ');
const THOUSAND = wordSet('hazaar hazar hajar thousand हजार');
// Modifiers: "saade X" = X + 0.5, "sava X" = X + 0.25, "paune X" = X - 0.25.
const MODIFIERS = new Map();
for (const [offset, list] of [[0.5, 'saade sade sadhe साढे साढ़े'], [0.25, 'sava sawa सवा'], [-0.25, 'paune pone पौने']]) {
  for (const word of list.split(' ')) MODIFIERS.set(normalize(word), offset);
}
const FRACTIONS = new Map();
for (const [value, list] of [[1.5, 'dedh derh डेढ़'], [2.5, 'dhai adhai ढाई अढ़ाई']]) {
  for (const word of list.split(' ')) FRACTIONS.set(normalize(word), value);
}

const isDigits = (t) => /^\d+$/.test(t);
const smallValue = (t) => (t in WORDS ? WORDS[t] : isDigits(t) && Number(t) < 100 ? Number(t) : null);

// Reads one number phrase starting at tokens[i]. Returns { value, end } or null.
function readNumber(tokens, i) {
  let total = 0;
  let current = null;
  let j = i;
  let offset = 0;
  while (j < tokens.length) {
    const t = tokens[j];
    const next = tokens[j + 1];
    if (MODIFIERS.has(t) && next !== undefined && smallValue(next) !== null) {
      if (current !== null) break;
      offset = MODIFIERS.get(t);
      j += 1;
    } else if (FRACTIONS.has(t) && (HUNDRED.has(next) || THOUSAND.has(next))) {
      if (current !== null) break;
      current = FRACTIONS.get(t);
      j += 1;
    } else if (HUNDRED.has(t) && (current !== null || total === 0)) {
      current = ((current ?? 1) + offset) * 100;
      offset = 0;
      j += 1;
    } else if (THOUSAND.has(t) && (current !== null || total === 0)) {
      total += ((current ?? 1) + offset) * 1000;
      current = null;
      offset = 0;
      j += 1;
    } else if (smallValue(t) !== null) {
      const v = smallValue(t);
      if (current === null) current = v;
      else if (current >= 100 && current % 100 === 0) current += v; // "six sau pachas"
      else if (current >= 20 && current < 100 && current % 10 === 0 && v < 10) current += v; // "fifty five"
      else if (current < 10 && v >= 10 && v % 5 === 0 && !isDigits(t) && !isDigits(tokens[j - 1])) current = current * 100 + v; // "six fifty"
      else break;
      j += 1;
    } else if (isDigits(t) && current === null && total === 0) {
      current = Number(t);
      j += 1;
    } else break;
  }
  if (j === i) return null;
  return { value: Math.round(total + (current ?? 0) + (current === null ? 0 : offset * (current < 100 ? 1 : 0))), end: j };
}

export function tokenize(text) {
  const tokens = normalize(text).split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < tokens.length;) {
    const found = readNumber(tokens, i);
    if (found) {
      out.push(String(found.value));
      i = found.end;
    } else {
      out.push(tokens[i]);
      i += 1;
    }
  }
  return out;
}
