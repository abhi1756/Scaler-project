// Connects the microphone, the parser, the conversation and the saved diary.
import { useEffect, useRef, useState } from 'react';
import { parse } from './lib/parser.js';
import { step, fail, initialState } from './lib/dialog.js';
import { load, save, addEntry, removeEntry, demoData } from './lib/store.js';
import { listen, speak, stopSpeaking, beep, canListen } from './lib/speech.js';
import { aiAvailable, improveParse } from './lib/ai.js';
import { R } from './lib/replies.js';
import { toISO } from './lib/dates.js';

const LOW_CONFIDENCE = 0.35;
// Short replies are understood locally; only new sentences go to the AI.
const LOCAL_INTENTS = ['confirm', 'deny', 'undo', 'cancel', 'hisaab'];

export function useVoice({ onHisaab }) {
  const today = toISO(new Date());
  const [data, setData] = useState(() => load(today));
  const [dialog, setDialog] = useState(initialState);
  const [message, setMessage] = useState(() => R.greeting(data.worker));
  const [heard, setHeard] = useState('');
  const [status, setStatus] = useState('ready'); // ready | listening | thinking
  const [showFallback, setShowFallback] = useState(!canListen);
  const [micProblem, setMicProblem] = useState(canListen ? '' : 'unsupported');
  const [llm, setLlm] = useState(false);

  // Refs keep speech callbacks working with the latest values.
  const dataRef = useRef(data);
  const dialogRef = useRef(dialog);
  const listener = useRef(null);
  const busy = useRef(false);

  useEffect(() => { aiAvailable().then(setLlm); }, []);
  useEffect(() => () => { listener.current?.cancel(); stopSpeaking(); }, []);

  const commit = (next) => {
    dataRef.current = next;
    setData(next);
    save(next);
  };

  const apply = (out, byVoice) => {
    dialogRef.current = out.state;
    setDialog(out.state);
    setMessage(out.say);
    if (out.fallback) setShowFallback(true);
    if (out.effect?.type === 'save') {
      commit(addEntry(dataRef.current, out.effect.entry, out.effect.employer));
      beep(1320, 0.2);
    }
    if (out.effect?.type === 'remove') commit(removeEntry(dataRef.current, out.effect.id));
    if (out.effect?.type === 'hisaab') onHisaab(out.effect.employerId);
    speak(out.say.hi, () => {
      if (byVoice && out.listen) startListening();
    });
  };

  const handle = async (text, byVoice) => {
    if (busy.current) return;
    busy.current = true;
    stopSpeaking();
    setHeard(text);
    let parsed = parse(text, { today, employers: dataRef.current.employers });
    const { mode } = dialogRef.current;
    if (llm && parsed.raw && (mode === 'idle' || mode === 'fix') && !LOCAL_INTENTS.includes(parsed.intent)) {
      setStatus('thinking');
      parsed = await improveParse(parsed, today, dataRef.current.employers);
    }
    setStatus('ready');
    busy.current = false;
    apply(step(dialogRef.current, parsed, { data: dataRef.current, today, now: Date.now() }), byVoice);
  };

  function startListening() {
    if (!canListen) return;
    listener.current?.cancel();
    stopSpeaking();
    beep();
    setHeard('');
    setStatus('listening');
    try {
      listener.current = listen({
        onInterim: setHeard,
        onDone: ({ text, confidence, error }) => {
          listener.current = null;
          setStatus('ready');
          if (error) {
            setMicProblem(error);
            setShowFallback(true);
            return;
          }
          setMicProblem('');
          if (!text || (confidence !== null && confidence < LOW_CONFIDENCE)) apply(fail(dialogRef.current), true);
          else handle(text, true);
        },
      });
    } catch {
      setStatus('ready');
      setShowFallback(true);
    }
  }

  const toggleMic = () => (status === 'listening' ? listener.current?.stop() : startListening());

  const cancelMic = () => {
    listener.current?.cancel();
    listener.current = null;
  };

  // Typed or tapped input: stop any open mic first so it cannot answer twice.
  const send = (text) => {
    cancelMic();
    handle(text, false);
  };

  const reset = () => {
    cancelMic();
    stopSpeaking();
    commit(demoData(today));
    dialogRef.current = initialState;
    setDialog(initialState);
    setStatus('ready');
    setHeard('');
    setMessage(R.greeting(dataRef.current.worker));
  };

  return { today, data, dialog, message, heard, status, showFallback, setShowFallback, micProblem, llm, toggleMic, send, reset };
}
