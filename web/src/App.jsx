import { useEffect, useRef, useState } from 'react';
import { useVoice } from './useVoice.js';
import EntryCard from './components/EntryCard.jsx';
import Answers from './components/Answers.jsx';
import Fallback from './components/Fallback.jsx';
import { EmployerList, HisaabCard } from './components/Hisaab.jsx';
import { entriesFor, totals, rupees } from './lib/ledger.js';
import { speak } from './lib/speech.js';
import { R } from './lib/replies.js';

const EXAMPLES = [
  'Aaj Sharma ji ki Sector 9 site pe pura din kaam kiya, 650 tay hua, 200 advance mila',
  'आज शर्मा जी के यहाँ काम किया, साढ़े छह हज़ार तय हुआ',
  'Sharma ji pe kitna baaki hai?',
  'Sharma ji ka hisaab banao',
];

const MIC_PROBLEMS = {
  unsupported: 'This browser has no speech recognition. Use Chrome, or type below.',
  'not-allowed': 'Microphone permission is off. Allow it, or type below.',
  'service-not-allowed': 'Speech service is blocked. Type below.',
  network: 'Speech recognition needs internet. Type below.',
  'audio-capture': 'No microphone found. Type below.',
};

const REMINDER_HOUR = 19;
const SHOWS_DRAFT = ['confirm', 'fix', 'sanity', 'last_rate', 'ask_rate', 'ask_paid'];

export default function App() {
  const [view, setView] = useState('home');
  const [card, setCard] = useState(null);
  const voice = useVoice({ onHisaab: (id) => { setView('hisaab'); setCard(id); } });
  const { today, data, dialog, message, heard, status } = voice;
  const [hour, setHour] = useState(() => new Date().getHours());
  const reminded = useRef(false);

  const all = totals(entriesFor(data));
  const recent = [...data.entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 3);
  const employerOf = (e) => data.employers.find((x) => x.id === e.employerId);
  const remind = hour >= REMINDER_HOUR && !data.entries.some((e) => e.date === today);
  const draft = dialog.draft?.employer && SHOWS_DRAFT.includes(dialog.mode) ? dialog.draft : null;

  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Browsers only allow speech after a tap, so the spoken reminder waits for the
  // first tap that is not on a control.
  useEffect(() => {
    if (!remind) return undefined;
    const once = (event) => {
      if (reminded.current || event.target.closest('button, a, input')) return;
      reminded.current = true;
      speak(R.reminder.hi);
    };
    window.addEventListener('pointerdown', once);
    return () => window.removeEventListener('pointerdown', once);
  }, [remind]);

  return (
    <main>
      <header className="top">
        <h1>दिहाड़ी <small>Dihaadi · बोलो काम, बनाओ हिसाब</small></h1>
        <span className="chip">{voice.llm ? '✨ AI: Claude' : 'AI key not set · using built-in parser'}</span>
      </header>

      <nav>
        <button className={view === 'home' ? 'on' : ''} onClick={() => { setView('home'); setCard(null); }}>🎤 बोलो<small>Speak</small></button>
        <button className={view === 'hisaab' ? 'on' : ''} onClick={() => setView('hisaab')}>📒 हिसाब<small>Accounts</small></button>
      </nav>

      {remind && <p className="banner">⏰ {R.reminder.hi}<small>{R.reminder.rom}</small></p>}

      {view === 'home' && (
        <section className="total-due">
          <strong>{rupees(all.due)} बाकी</strong>
          <small>Total due from all employers</small>
        </section>
      )}

      <section className="talk">
        <div className="bubble" aria-live="polite">
          <p>{message.hi}</p>
          <small>{message.rom}</small>
          <button aria-label="Hear again" onClick={() => speak(message.hi)}>🔊</button>
        </div>
        <button className={`mic ${status}`} onClick={voice.toggleMic} aria-label="बोलो (Speak)">
          <span aria-hidden="true">{status === 'thinking' ? '⏳' : '🎤'}</span>
          {status === 'listening' ? 'सुन रहे हैं…' : 'बोलो'}
          <small>{status === 'listening' ? 'Tap to stop' : 'Speak'}</small>
        </button>
        {heard && <p className="heard">“{heard}”</p>}
        {voice.micProblem && <p className="warn">{MIC_PROBLEMS[voice.micProblem] || 'Mic problem. Type below.'}</p>}
        {draft && (
          <EntryCard draft today={today} employer={draft.employer}
            entry={{ ...draft, dayType: draft.dayType || 'full', rate: draft.rate || 0 }} />
        )}
        <Answers state={dialog} send={voice.send} />
        <button className="link" onClick={() => voice.setShowFallback(!voice.showFallback)}>
          ⌨️ {voice.showFallback ? 'बंद करें / Hide typing' : 'लिखकर बताएँ / Type instead'}
        </button>
        {voice.showFallback && (
          <>
            <Fallback state={dialog} employers={data.employers} send={voice.send} />
            <div className="examples">
              <small>Try one of these (tap to send):</small>
              {EXAMPLES.map((x) => <button key={x} onClick={() => voice.send(x)}>{x}</button>)}
            </div>
          </>
        )}
      </section>

      {view === 'home' && (
        <section>
          <h2>पिछली एंट्री <small>Recent entries</small></h2>
          {recent.map((e) => <EntryCard key={e.id} entry={e} employer={employerOf(e)} today={today} />)}
        </section>
      )}
      {view === 'hisaab' && (card
        ? <HisaabCard data={data} employerId={card} today={today} onClose={() => setCard(null)} />
        : <EmployerList data={data} onOpen={setCard} />)}

      <footer>
        <small>Your diary stays in this browser. Voice recognition is done by your browser and needs internet.</small>
        <button className="link" onClick={() => { voice.reset(); setCard(null); }}>↺ Reset demo data</button>
      </footer>
    </main>
  );
}
