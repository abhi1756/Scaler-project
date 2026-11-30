# Demo video script (target 2:45, limit 3:00)

## Before recording
- Run `docker compose up --build`, open http://localhost:3000 in **Chrome**, allow the microphone.
- Press **Reset demo data**. Check the internet connection and turn the volume up.
- Record screen **with microphone and system sound**, so judges hear both you and the app's reply
  (OBS Studio does this well). Make a 20-second test recording and listen to it first.
- Wait for the app to finish speaking. It reopens the mic by itself after a question.
- Do two full practice runs. If a sentence is misheard on camera, correct it by voice:
  that shows the product working.

| Time | Show | You say (to the viewer) | You say (to the app) |
|---|---|---|---|
| 0:00–0:20 | Home screen | "Raju is a mason paid by the day. His wage is agreed by word of mouth. At month end he remembers more days than the contractor does, and he has nothing to show." | |
| 0:20–0:30 | Mic button | "Dihaadi is a voice wage diary. No typing, no forms." | |
| 0:30–1:05 | Tap बोलो once | "One tap, and Raju just talks." | "आज शर्मा जी की सेक्टर 9 साइट पे पूरा दिन काम किया, 650 तय हुआ, 200 एडवांस मिला" then "हाँ" |
| 1:05–1:40 | Tap बोलो | "Voice recognition can get numbers wrong, so Dihaadi checks." | "कल शर्मा जी के यहाँ पूरा दिन काम किया, 6500 तय हुआ" → "650" → "नहीं" → "आधा दिन था" → "हाँ" |
| 1:40–2:00 | Tap बोलो | "He can simply ask." | "शर्मा जी पे कितना बाकी है?" |
| 2:00–2:25 | Tap बोलो, scroll the card | "On settlement day he has a dated record to share." Tap **WhatsApp पे भेजो**. | "शर्मा जी का हिसाब बनाओ" |
| 2:25–2:45 | Type instead panel | "If it is too noisy there are big buttons. The app starts with one Docker command and no API keys; an AI parser is optional. Next: a pilot with 100 workers. Dihaadi: बोलो काम, बनाओ हिसाब." | |

## Notes
- Do not claim offline voice, saved voice clips, or pilot results. None of these exist yet.
- Do not show personal chats or contacts when WhatsApp opens. Stop at the prefilled message
  or use a window with nothing private in it.
- Upload to YouTube as **Unlisted** or **Public**, then open the link in a private window to check it.
