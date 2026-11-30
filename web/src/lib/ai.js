// Optional AI understanding. Any failure falls back to the built-in parser.
export async function aiAvailable() {
  try {
    const res = await fetch('/api/health');
    return Boolean((await res.json()).llm);
  } catch {
    return false;
  }
}

export async function improveParse(local, today, employers) {
  try {
    const res = await fetch('/api/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: local.raw, today, employers: employers.map((e) => e.name) }),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return local;
    const ai = await res.json();
    if (ai.intent === 'unclear') return local;
    const numbers = [ai.agreed_rate, ai.amount_paid, ai.advance].filter((n) => n !== null);
    return {
      ...local,
      ...ai,
      question_type: ai.question_type || local.question_type,
      numbers: local.numbers.length ? local.numbers : numbers,
    };
  } catch {
    return local;
  }
}
