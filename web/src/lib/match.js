// Fuzzy employer-name matching across Devanagari, Roman and accent variations:
// "शर्मा जी", "Sarma ji" and "Sharma sahab" all match "Sharma ji".
import { normalize } from './numbers.js';

const CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h',
};
const VOWELS = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri' };
const SIGNS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o' };

export const HONORIFICS = new Set(
  'ji जी sahab saheb sahib साहब साहेब seth सेठ contractor कॉन्ट्रैक्टर कांट्रेक्टर ठेकेदार thekedar madam मैडम bhai भाई babu बाबू sir सर'
    .split(' ').map(normalize),
);

export function transliterate(word) {
  const chars = [...word];
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const c = chars[i];
    if (c in CONSONANTS) {
      out += CONSONANTS[c];
      const next = chars[i + 1];
      // Add the inherent "a" unless a vowel sign or virama follows, or the word ends.
      if (next !== undefined && !(next in SIGNS) && next !== '्') out += 'a';
    } else if (c in VOWELS) out += VOWELS[c];
    else if (c in SIGNS) out += SIGNS[c];
    else if (c === 'ं') out += 'n';
    else if (c !== '्') out += c;
  }
  return out;
}

export function nameKey(name) {
  let words = normalize(name).split(' ').filter((w) => w && !HONORIFICS.has(w));
  words = words.map((w) => w.replace(/(?<=..)(ji|जी)$/u, ''));
  return transliterate(words.join(''))
    .replace(/sh/g, 's')
    .replace(/v/g, 'w')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1');
}

export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// Returns { match } for a clear winner, { options } when two are close, or {}.
export function matchEmployer(spoken, employers) {
  const key = nameKey(spoken || '');
  if (!key) return {};
  const scored = employers
    .map((employer) => {
      const keys = [employer.name, employer.hi].filter(Boolean).map(nameKey);
      const score = Math.max(...keys.map((k) => {
        if (k === key) return 1;
        if (k[0] !== key[0]) return 0;
        return 1 - distance(k, key) / Math.max(k.length, key.length);
      }));
      return { employer, score };
    })
    .filter((s) => s.score >= 0.75)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return {};
  if (scored.length > 1 && scored[0].score - scored[1].score < 0.15) {
    return { options: [scored[0].employer, scored[1].employer] };
  }
  return { match: scored[0].employer };
}
