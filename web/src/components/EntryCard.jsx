import { DAY, when } from '../lib/replies.js';
import { rupees, received } from '../lib/ledger.js';

export default function EntryCard({ entry, employer, today, draft }) {
  const day = DAY[entry.dayType] || DAY.full;
  const date = when(entry.date, today);
  return (
    <article className={draft ? 'card entry draft' : 'card entry'}>
      <span className="icon" aria-hidden="true">{day.icon}</span>
      <div className="grow">
        <strong>{employer?.hi || employer?.name}</strong>
        <small>{employer?.name}{entry.site ? ` · ${entry.site}` : ''}</small>
        <span>📅 {date.hi} · {day.hi}</span>
      </div>
      <div className="money">
        {entry.dayType !== 'payment' && <strong>{rupees(entry.rate)}</strong>}
        {received(entry) > 0 && <span className="got">✓ {rupees(received(entry))} मिला</span>}
      </div>
    </article>
  );
}
