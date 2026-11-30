// Big tap targets that mirror whatever the app just asked by voice.
import { rupees } from '../lib/ledger.js';

const YES_NO = ['confirm', 'new_employer', 'last_rate', 'confirm_undo'];

export default function Answers({ state, send }) {
  const { mode, draft } = state;
  if (YES_NO.includes(mode)) {
    return (
      <div className="answers">
        <button className="yes" onClick={() => send('haan')}>✅ हाँ<small>Yes</small></button>
        <button className="no" onClick={() => send('nahi')}>❌ नहीं<small>No</small></button>
      </div>
    );
  }
  if (mode === 'choose_employer') {
    return (
      <div className="answers">
        {draft.options.map((e) => <button key={e.id} onClick={() => send(e.name)}>👤 {e.name}</button>)}
      </div>
    );
  }
  if (mode === 'sanity') {
    return (
      <div className="answers">
        {[draft.rate, draft.suggestion].map((n) => <button key={n} onClick={() => send(String(n))}>{rupees(n)}</button>)}
      </div>
    );
  }
  return null;
}
