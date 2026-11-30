import { describe, it, expect } from 'vitest';
import { tokenize } from './numbers.js';
import { matchEmployer } from './match.js';
import { parse } from './parser.js';

const today = '2026-11-30'; // a Monday
const employers = [
  { id: 'e1', name: 'Sharma ji', hi: 'शर्मा जी' },
  { id: 'e2', name: 'Gupta Contractor', hi: 'गुप्ता कॉन्ट्रैक्टर' },
];
const p = (text) => parse(text, { today, employers });

describe('number words', () => {
  it.each([
    ['saade chhe sau', 650], ['साढ़े छह सौ', 650], ['dedh sau', 150], ['डेढ़ सौ', 150],
    ['dhai hazaar', 2500], ['six fifty', 650], ['six hundred fifty', 650], ['चार सौ पचास', 450],
    ['paune saat sau', 675], ['sava do sau', 225], ['ek hazaar do sau', 1200], ['६५०', 650], ['2,450', 2450],
  ])('%s', (text, value) => {
    expect(tokenize(text)).toEqual([String(value)]);
  });
  it('keeps two separate amounts apart', () => {
    expect(tokenize('650 200')).toEqual(['650', '200']);
  });
});

describe('employer matching', () => {
  it.each(['Sarma ji', 'शर्मा जी', 'Sharmaji', 'Sharma sahab'])('%s -> Sharma ji', (name) => {
    expect(matchEmployer(name, employers).match?.id).toBe('e1');
  });
  it('does not confuse Verma with Sharma', () => {
    expect(matchEmployer('Verma ji', employers)).toEqual({});
  });
  it('asks when two names are close', () => {
    const close = [{ id: 'a', name: 'Ramesh ji' }, { id: 'b', name: 'Rakesh ji' }];
    expect(matchEmployer('Rasesh ji', close).options).toHaveLength(2);
  });
});

describe('logging', () => {
  it('Hinglish sentence from the Round 1 idea', () => {
    expect(p('Aaj Sharma ji ki Sector 9 site pe pura din kaam kiya, 650 tay hua, 200 advance mila')).toMatchObject({
      intent: 'log', date: today, employer_name: 'Sharma ji', site: 'Sector 9',
      day_type: 'full', agreed_rate: 650, advance: 200, amount_paid: null,
    });
  });
  it('Devanagari, as Chrome returns it', () => {
    expect(p('आज शर्मा जी के यहां पूरा दिन काम किया ६५० तय हुआ २०० मिला')).toMatchObject({
      intent: 'log', date: today, day_type: 'full', agreed_rate: 650, amount_paid: 200,
    });
  });
  it('half day yesterday with spoken numbers', () => {
    expect(p('kal gupta contractor ke yahan aadha din kaam kiya rate saade chhe sau')).toMatchObject({
      date: '2026-11-29', day_type: 'half', agreed_rate: 650,
    });
  });
  it('label before the second number', () => {
    expect(p('Sharma ji ke yahan kaam kiya 650 hai advance 200')).toMatchObject({ agreed_rate: 650, advance: 200 });
  });
  it('payment only', () => {
    expect(p('Sharma ji ne 2000 rupaye diye')).toMatchObject({ day_type: 'payment', amount_paid: 2000 });
  });
  it('full payment received is not read as a full day', () => {
    expect(p('Sharma ji ke yahan kaam kiya pura paisa mil gaya')).toMatchObject({ paid_full: true });
  });
  it('Bhojpuri phrasing', () => {
    expect(p('aaj Sharma ji kaam kailin 500 paisa milal')).toMatchObject({ day_type: 'full', amount_paid: 500 });
  });
  it('weekday and overtime', () => {
    expect(p('shanivar ko overtime kiya Sharma ji 700')).toMatchObject({ date: '2026-11-28', day_type: 'overtime' });
  });
});

describe('questions and commands', () => {
  it.each([
    ['Sharma ji pe kitna baaki hai?', 'due', 'all'],
    ['शर्मा जी पे कितना बाकी है', 'due', 'all'],
    ['Is mahine kitne din kaam kiya?', 'days', 'month'],
    ['Pichhle hafte kitna mila?', 'paid', 'lastweek'],
  ])('%s', (text, type, period) => {
    expect(p(text)).toMatchObject({ intent: 'question', question_type: type, period });
  });
  it.each(['haan', 'हाँ', 'sahi hai', 'ठीक है', 'yes'])('confirm: %s', (t) => expect(p(t).intent).toBe('confirm'));
  it.each(['nahi', 'नहीं', 'galat hai', 'sahi nahi hai'])('deny: %s', (t) => expect(p(t).intent).toBe('deny'));
  it.each(['pichhla wala hatao', 'galti ho gayi', 'पिछला वाला हटाओ'])('undo: %s', (t) => expect(p(t).intent).toBe('undo'));
  it('hisaab card', () => expect(p('Sharma ji ka hisaab banao').intent).toBe('hisaab'));
  it('correction swap', () => expect(p('650 nahi 700').swap).toEqual({ from: 650, to: 700 }));
  it('noise is unclear', () => expect(p('hello hello').intent).toBe('unclear'));
});
