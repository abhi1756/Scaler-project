// For noisy sites or browsers without speech: buttons, a number pad and a text box.
import { useState } from 'react';

const DAYS = [['pura din kaam kiya', '🧱 पूरा दिन'], ['aadha din kaam kiya', '🌗 आधा दिन'], ['overtime kiya', '🌙 ओवरटाइम']];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];

export default function Fallback({ state, employers, send }) {
  const [text, setText] = useState('');
  const [digits, setDigits] = useState('');
  const { mode } = state;
  const wantsNumber = ['ask_rate', 'ask_paid', 'last_rate', 'sanity'].includes(mode);

  const press = (key) => {
    if (key === '⌫') setDigits(digits.slice(0, -1));
    else if (key === '✓') {
      if (digits) send(digits);
      setDigits('');
    } else if (digits.length < 6) setDigits(digits + key);
  };

  return (
    <section className="fallback">
      {mode === 'idle' && (
        <div className="answers">
          {DAYS.map(([value, label]) => <button key={value} onClick={() => send(value)}>{label}</button>)}
        </div>
      )}
      {(mode === 'ask_employer' || mode === 'which_hisaab') && (
        <div className="answers">
          {employers.map((e) => <button key={e.id} onClick={() => send(e.name)}>👤 {e.name}</button>)}
        </div>
      )}
      {wantsNumber && (
        <div className="pad">
          <output aria-live="polite">₹ {digits || '—'}</output>
          {KEYS.map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(text); setText(''); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="यहाँ लिखिए / Type here" aria-label="Type what you want to say" />
        <button type="submit">भेजें<small>Send</small></button>
      </form>
    </section>
  );
}
