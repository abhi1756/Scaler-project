# दिहाड़ी · Dihaadi

A voice wage diary for India's daily-wage workers. Speak the day's work; Dihaadi
records it, reads it back, and keeps the account of what each employer still owes.

Theme: **Livelihoods and small business** (Scaler × Flow, Build for Bharat).

## Run it

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Google Chrome**. No API keys and no `.env` file are needed.

- Browsers allow the microphone only on `localhost` or HTTPS.
- Chrome's speech recognition needs an internet connection.
- No microphone? Press **Type instead** and tap the example sentences.

Without Docker (Node 22.12 or newer): `npm ci && npm run build && npm start`

## Try this conversation

1. Tap **बोलो** and say: *"Aaj Sharma ji ki Sector 9 site pe pura din kaam kiya, 650 tay hua, 200 advance mila."*
2. Dihaadi reads the entry back. Say **"haan"**. The mic reopens by itself.
3. Log another day with **6500** as the wage. It asks: "₹6,500 bola ya ₹650?"
4. Say **"nahi"**, then only the fix: *"650 nahi 700"*.
5. Ask: *"Sharma ji pe kitna baaki hai?"*
6. Say: *"Sharma ji ka hisaab banao"*, then share it on WhatsApp.
7. Say: *"galti ho gayi"* to remove the last saved entry.

The app starts with demo data for a worker, Raju. **Reset demo data** restores it.

## When things go wrong

| Situation | What Dihaadi does |
|---|---|
| Wage not said | Offers the last wage for that employer, or asks only for the wage |
| Employer not said | Asks only for the employer |
| New employer | Reads the name back to confirm |
| Accent or spelling ("Sarma ji", "शर्मा जी") | Fuzzy-matches the saved employer; asks if two are close |
| Unlikely amount | "₹6,500 bola ya ₹650?" |
| Wrong entry | "nahi", then say only what to change |
| Noise or low confidence | Asks again once, then shows big buttons and a number pad |
| No mic or unsupported browser | Text box and buttons; replies are still spoken |
| 7 pm with nothing logged | Shows a reminder while the app is open, and speaks it after a tap |

## How it works

```
Mic -> browser speech recognition (hi-IN) -> parser -> conversation -> speech reply
                                             |
                                             +-- optional Claude parser (server, needs a key)
Diary: browser localStorage
```

| File | Role |
|---|---|
| `web/src/lib/numbers.js` | Hindi, Hinglish and English number words ("saade chhe sau" = 650) |
| `web/src/lib/parser.js` | Intent, date, day type, wage, payment and advance |
| `web/src/lib/match.js` | Employer matching across Devanagari and Roman spellings |
| `web/src/lib/dialog.js` | The conversation, including every error case above |
| `web/src/lib/ledger.js` | All wage arithmetic |
| `web/src/lib/speech.js` | Listening and speaking |
| `server/` | Serves the app; optional AI parsing |

## Optional AI parser

Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. New sentences are then
parsed by Claude (default `claude-haiku-5-5`), and the built-in parser takes over
if the call fails or takes too long. When this is on, the sentence and employer
names are sent to Anthropic.

## Tests

```bash
npm test
```

## Limits of this prototype

- The built-in parser handles common wage sentences, not every possible phrasing.
- Speech recognition is provided by the browser, which may send audio to an online service.
- The diary is stored in one browser. There is no backup or login yet.
- Original **voice clips are not recorded**; the typed transcript of each entry is saved.
- A worker's own record is supporting evidence, not legal proof.
