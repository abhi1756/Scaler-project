// Serves the built web app. The AI parser is optional: without a key the
// browser's own parser does all the work.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiEnabled, aiParse } from './ai.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');
const port = process.env.PORT || 3000;
const app = express();

app.use(express.json({ limit: '4kb' }));

// Simple per-IP limit so a public live link cannot drain an API key.
const hits = new Map();
function limited(ip, max = 30, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, llm: aiEnabled() });
});

app.post('/api/parse', async (req, res) => {
  if (!aiEnabled()) return res.status(503).json({ error: 'key not set' });
  const { text, today, employers } = req.body || {};
  if (typeof text !== 'string' || !text.trim() || text.length > 500) {
    return res.status(400).json({ error: 'text required (max 500 characters)' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || '')) {
    return res.status(400).json({ error: 'today must be YYYY-MM-DD' });
  }
  if (limited(req.ip)) return res.status(429).json({ error: 'too many requests' });
  try {
    const names = Array.isArray(employers) ? employers.slice(0, 20).map(String) : [];
    res.json(await aiParse(text, today, names));
  } catch (error) {
    console.error('AI parse failed:', error.message);
    res.status(502).json({ error: 'ai unavailable' });
  }
});

app.use(express.static(dist));

app.listen(port, '0.0.0.0', () => {
  console.log(`Dihaadi running on http://localhost:${port}`);
  console.log(aiEnabled() ? 'AI parser: on' : 'AI parser: key not set, using built-in parser');
});
