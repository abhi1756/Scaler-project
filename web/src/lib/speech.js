// Thin wrappers over the browser's speech recognition and speech synthesis.
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const canListen = Boolean(Recognition);

const SILENCE_MS = 2500;
const NO_SPEECH_MS = 8000;

// Listens once. Calls onDone({ text, confidence, error }) exactly one time.
export function listen({ onInterim, onDone }) {
  const rec = new Recognition();
  rec.lang = 'hi-IN';
  rec.continuous = true;
  rec.interimResults = true;

  let finalText = '';
  let interim = '';
  const confidences = [];
  let error = null;
  let cancelled = false;
  let timer = setTimeout(() => rec.stop(), NO_SPEECH_MS);

  rec.onresult = (event) => {
    interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) {
        finalText += `${result[0].transcript} `;
        // Some browsers report 0 for "unknown", so only keep real scores.
        if (result[0].confidence > 0) confidences.push(result[0].confidence);
      } else interim += result[0].transcript;
    }
    onInterim?.(`${finalText}${interim}`.trim());
    clearTimeout(timer);
    timer = setTimeout(() => rec.stop(), SILENCE_MS);
  };
  rec.onerror = (event) => {
    if (event.error !== 'no-speech' && event.error !== 'aborted') error = event.error;
  };
  rec.onend = () => {
    clearTimeout(timer);
    if (cancelled) return;
    const confidence = confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null;
    onDone({ text: (finalText || interim).trim(), confidence, error });
  };
  rec.start();

  return {
    stop: () => rec.stop(),
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
      rec.abort();
    },
  };
}

let turn = 0;

export function stopSpeaking() {
  turn += 1;
  window.speechSynthesis?.cancel();
}

// Speaks Hindi text; onEnd runs once, even if the browser never reports the end.
export function speak(text, onEnd) {
  stopSpeaking();
  const mine = turn;
  let done = false;
  const finish = () => {
    if (done || mine !== turn) return;
    done = true;
    onEnd?.();
  };
  const synth = window.speechSynthesis;
  if (!synth) {
    setTimeout(finish, 600);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'hi-IN';
  utterance.rate = 0.92;
  const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith('hi'));
  if (voice) utterance.voice = voice;
  utterance.onend = finish;
  utterance.onerror = finish;
  synth.speak(utterance);
  setTimeout(finish, 2500 + text.length * 110);
}

let audio;
export function beep(frequency = 880, seconds = 0.12) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = frequency;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // Sound is a nicety; ignore if the browser blocks it.
  }
}
