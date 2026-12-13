# Handbloom

Translate sign language into text and speech in any language. Point a camera at someone signing, or load a short clip, and read the result on screen. The interface is a night valley of glowing flowers that reacts to your mouse and scroll.

## Features

- **Live camera translation.** Captions update every few seconds while you sign. Frames are only sent when hands are moving.
- **Recorded clips and photos.** Record on a phone, or choose a video or a few photos.
- **464 target languages.** Search by English or native name, or type any language that is not listed.
- **About 50 sign languages** to choose from, plus automatic detection.
- **Show on screen** as large full-screen captions, **speak aloud** with the device's voices, or **copy** the text.
- Frosted-glass interface, ambient sound, and a responsive layout for phones.

## Quick start

You need Node.js 18 or newer. There are no npm dependencies and **no API key is required**.

```bash
git clone <your-repo-url> handbloom
cd handbloom
npm start
```

Open http://localhost:3000.

## How translation works

1. The browser samples still frames from the camera or clip and sends them to `POST /api/translate` on your server.
2. The server forwards the frames to a vision model, which reads the signs and returns JSON with the English meaning and the translation.
3. The page shows the result as captions, with speech and copy options.

By default the server uses the free **LLM7** service (`https://api.llm7.io/v1`), an OpenAI-compatible API that accepts the placeholder key `unused`. You can point it at any other OpenAI-compatible service that accepts images, including a local one such as Ollama (`OPENAI_BASE_URL=http://localhost:11434/v1`, with a vision model in `OPENAI_MODEL`).

### Read this before relying on the free service

- **Privacy.** Camera frames are sent to a third-party service. Its public documentation does not state a privacy policy, so do not use it for anything sensitive.
- **Reliability.** It is a small independent service with no uptime promise, and its limits (about 30 requests a minute in total) can change without notice. Live mode makes a request every few seconds, so one user is fine but a busy public site would hit the limit.
- **Accuracy.** Free general models are much weaker than a top vision model at reading signs. Expect mistakes, mostly on anything beyond clear single signs and fingerspelling.
- **Not tested against the real service.** The request format follows the service's documentation and was tested against a stand-in server, but I could not call the real service when building this. If images are rejected, try another `OPENAI_BASE_URL` or `OPENAI_MODEL`.

### Better accuracy (optional)

Set `ANTHROPIC_API_KEY` and the server switches to the Anthropic API automatically. No code changes are needed.

## Configuration

Everything is optional. Set values in a `.env` file (copy `.env.example`) or as environment variables.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_BASE_URL` | `https://api.llm7.io/v1` | OpenAI-compatible service that accepts images. |
| `OPENAI_API_KEY` | `unused` | Key for that service, if it needs one. |
| `OPENAI_MODEL` | first model that lists image input | Model name to use. |
| `ANTHROPIC_API_KEY` | none | If set, use the Anthropic API instead. |
| `MODEL_ACCURATE` / `MODEL_LIVE` | `claude-sonnet-5-5` / `claude-haiku-5-5` | Models for clips and for the live camera, when using the Anthropic API. |
| `PROVIDER` | automatic | Force `openai` or `anthropic`. |
| `PORT` | `3000` | Port for the local server. |
| `RATE_LIMIT_PER_MIN` | `25` | Requests allowed per IP per minute. |

## Deploying

### Netlify

The repo includes `netlify.toml`, which publishes `public/` and serves `/api/translate` from the Netlify Function in `netlify/functions/translate.mjs`. No environment variables are needed: Netlify AI Gateway provides Anthropic credentials to the function automatically, so the app uses the more accurate Anthropic models (`MODEL_ACCURATE` / `MODEL_LIVE`). Netlify sites are served over `https://`, so the camera works.

### Vercel

1. Push this repo to GitHub.
2. In Vercel choose **Add New > Project** and import the repo. Leave the framework as "Other" and the build settings empty. `vercel.json` already serves `public/` and sets up the translate function.
3. Deploy. No environment variables are needed. Vercel gives you an `https://` address, so the camera works.

Notes for Vercel:
- The translate function is allowed to run for up to 60 seconds (`vercel.json`). Plans with a lower cap will cut long reads short, so check your plan's function time limit.
- The rate limit is kept in memory, and serverless instances do not share it, so it is only a soft limit.

### Your own server

Any host that runs Node 18+ works (a VPS, Render, Railway, Fly.io, and similar). Start command: `npm start`. Put it behind https, because browsers allow the camera only on `https://` pages or on `localhost`.

## Project structure

```
public/
  index.html    page markup
  styles.css    all styling
  app.js        valley animation, language list, camera, live loop, UI
netlify/functions/translate.mjs   Netlify Function for /api/translate
netlify.toml       Netlify settings (publish folder, headers)
api/translate.js   Vercel serverless function for /api/translate
lib/translate.js   shared translation logic and providers
server.js          local server: static files and /api/translate
vercel.json        Vercel settings (static folder, function time limit, headers)
.env.example       configuration template
```

## Limitations

- Reading sign language from still frames is hard. Short, clear signs, fingerspelling and common phrases work best. Fast signing, regional variants and facial grammar can be missed, and unsure words are marked `[?]`.
- Live captions trail the signing by a few seconds.
- About 50 of the world's 300 or so sign languages are listed. Choose "Another sign language" or automatic detection for the rest.
- Do not rely on it for medical, legal or emergency conversations.
- Spoken output depends on the voices installed on the device.

## License

MIT. See `LICENSE`.
