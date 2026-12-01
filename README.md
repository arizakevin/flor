# Flor

Flor is an open-source AI learning companion for kids. A friendly robot chats
with your child by text or voice, teaches with guided questions (an Aristotelian
approach), remembers what the child likes, and gently reminds them about manners,
water breaks and quiet time. It speaks English and Spanish.

Flor has **no backend**. It is a static web app (React, Vite, TypeScript) that
runs in the browser. There are no accounts, no analytics and no ads. The child
profile, memory and conversation history are stored in the browser only.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

Other scripts: `npm run build` (type-check and production build), `npm run preview`,
`npm run lint`, `npm test`.

## Choose how Flor thinks

Flor opens straight into the app. The first time it needs the AI, a parent is
asked to pick an engine (you can change it any time in Settings, then "AI & Data",
behind the parent PIN when one is set). Until then Flor only shows a short
greeting and a "Parents: set up Flor's brain" button.

| Engine | Cost | Voice | Notes |
| --- | --- | --- | --- |
| **On this device** (WebLLM, Llama 3.2 3B) | Free | Browser speech | Needs WebGPU (recent Chrome, Edge or Safari). One-time download of about 2 GB, then works offline. Less capable than OpenAI, so stay nearby while your child uses it. |
| **OpenAI key** | Pay as you go | **Live voice** (Realtime), the only engine with it | Create a project key at <https://platform.openai.com/api-keys> and set a monthly spend limit (Billing, then Limits). |
| **OpenRouter or compatible** | Per provider | Browser speech | Any OpenAI-compatible base URL, key and model id. |
| **Ollama on this computer** | Free | Browser speech | Run Ollama yourself and allow this page: `OLLAMA_ORIGINS="http://localhost:3000" ollama serve`. |

Keys are stored in this browser's `localStorage` and are only sent to the
endpoint of the engine they belong to. They are never included in data exports.
Default OpenAI model names live in `src/lib/ai/config.ts`; OpenAI retires model
names over time, so update them if requests fail with "model not found". The
on-device model list is in `src/lib/ai/engines/webllmCatalog.ts`.

## Safety filter

Every engine goes through an on-device safety filter (`src/lib/ai/safety/`). Rules
in English and Spanish check what the child types or says before any model is
called, and check the model's reply before it is shown. Sensitive topics (abuse,
self-harm, strangers asking for photos or secrets, meeting people or sharing
personal details, weapons, medicine and drugs, attempts to change Flor's rules)
get a fixed, kind answer that tells the child to talk to a grown-up. Replies that
leave Flor's role, switch script or language, agree to meet, include phone numbers
or links, or ask for personal details are replaced. Behind the pattern rules, Flor also asks the chosen AI to double-check each message for safety (one short classification request; with OpenAI it also uses OpenAI's free moderation check). Hits are marked in the safety notes. Flagged messages are kept in
a private list in Settings, "AI & Data", "Safety notes" (local only, included in
the export, erased by "Clear all data"). Run the rule tests with `npm test`.

The filter is a safety net, **not a replacement for supervision**: it can miss
things, and it sometimes reacts to harmless words. With OpenAI live voice, the
child's transcript is checked before each answer, but a spoken reply cannot be
recalled once it starts.

## Cost

On-device and Ollama are free. With OpenAI or OpenRouter you pay the provider
directly for what your child uses. Text chat with the browser's free voice costs
only fractions of a cent per message. **Live voice** (OpenAI Realtime, an opt-in
switch in Settings, "AI & Data", off by default) is natural but costs roughly 2
to 3 cents per minute of talking, so a short chat can add up quickly. Live voice
hangs up after about 45 seconds of silence, caps each spoken answer and keeps
the conversation short to limit the bill. A spend limit on the key caps the
worst case. Parents can also set daily and hourly interaction limits and quiet
hours.

## Safety notes for parents

- Supervise young children. AI answers can be wrong or unexpected, and Flor is
  not a substitute for adult guidance.
- If you use a paid engine, set a spend limit on the key before handing the device to a child.
- Turn on the parent PIN (Settings, General) so the key and settings are out of
  reach. If the PIN is forgotten, the only way back in is to erase Flor's data
  on that device.
- Keys live on the device where you entered them. Use a trusted device and
  browser, and use "Clear all data" when you are done on a shared one.
- Where conversations go depends on the engine: nowhere (on this device), or to
  OpenAI, OpenRouter (and the model provider behind it) or your own Ollama. See the
  in-app privacy page and each provider's own policies.
- Voice outside OpenAI live mode uses your browser's speech features. Speech
  recognition is done by the browser, not by Flor: Chrome sends microphone audio
  to Google to transcribe it, and Safari can transcribe on the device for some
  languages and otherwise uses Apple's servers. Flor never receives that audio.
  Typing avoids it entirely.
- Downloading an on-device model contacts Hugging Face and GitHub once; after that
  the model is cached in the browser.

## Your data

Settings, then "AI & Data" offers **Export data** (profile, preferences, memory
and history as JSON), **Import data**, and **Clear all data** (which also removes
the key).

## Deploy to Vercel

Flor is a static site, so no environment variables or serverless functions are needed.

- Import the repository in Vercel, framework preset **Vite**, build command
  `npm run build`, output directory `dist`.
- `vercel.json` already rewrites all routes to `index.html` for client-side routing.
- Voice mode needs HTTPS (microphone access), which Vercel provides.

Any other static host works too (`npm run build`, then serve `dist/` with a
fallback to `index.html`).

## License

[MIT](LICENSE) © 2025-2026 Kevin Ariza
