# 🎙 PodcastAI Backend

Real-time podcast assistant — Node.js backend.  
Handles audio streaming, transcription, AI suggestions, and private earpiece delivery.

---

## What This Does

Two podcast hosts connect from separate devices. Each streams audio from their Blue microphone to this server via WebSocket. When a host presses **Help**, the server:

1. Flushes their audio buffer and transcribes any remaining speech (OpenAI Whisper)
2. Pulls the last 20 lines of conversation context
3. Sends the context to GPT-4 with a prompt to generate a short, natural suggestion
4. Converts that suggestion to speech (ElevenLabs)
5. Sends the audio **only** to the host who asked — the other host never receives it

---

## Project Structure

```
src/
├── index.js               — Server entry point (Express + HTTP + WebSocket)
├── config/
│   └── index.js           — All env vars validated and exported from here
├── middleware/
│   └── auth.js            — JWT verification for HTTP and WebSocket
├── routes/
│   ├── auth.js            — POST /auth/register, /auth/login, /auth/refresh
│   ├── sessions.js        — Session CRUD + HTTP fallback for /suggest
│   └── transcript.js      — GET /sessions/:id/transcript
├── services/
│   ├── transcription.js   — OpenAI Whisper wrapper
│   ├── ai.js              — GPT-4 suggestion generator
│   └── tts.js             — ElevenLabs text-to-speech
├── websocket/
│   └── handler.js         — Full WebSocket handler (audio streaming + routing)
└── store/
    └── sessionStore.js    — In-memory store (swap for Redis in production)
```

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in:

| Variable | Where to get it |
|----------|----------------|
| `JWT_SECRET` | Run: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `JWT_REFRESH_SECRET` | Same as above, generate a different value |
| `OPENAI_API_KEY` | https://platform.openai.com/api-keys |
| `ELEVENLABS_API_KEY` | https://elevenlabs.io/app/settings/api-keys |
| `ELEVENLABS_VOICE_ID` | From your ElevenLabs voice library |

### 3. Start the server

```bash
# Development (auto-restarts on file changes)
npm run dev

# Production
npm start
```

Server starts on `http://localhost:4000` and `ws://localhost:4000`.

---

## API Quick Reference

### Authentication
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/auth/register` | No | Create account |
| POST | `/v1/auth/login` | No | Login, returns JWT |
| POST | `/v1/auth/refresh` | No | Refresh access token |

### Sessions
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/sessions` | Yes | Create session |
| POST | `/v1/sessions/join` | Yes | Join with join code |
| GET | `/v1/sessions/:id` | Yes | Get session status |
| POST | `/v1/sessions/:id/end` | Yes | End session |
| POST | `/v1/sessions/:id/suggest` | Yes | Trigger AI suggestion (HTTP fallback) |

### Transcript
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/v1/sessions/:id/transcript` | Yes | Get full transcript |

### WebSocket
Connect to: `ws://localhost:4000?token=JWT&sessionId=sess_xxx&hostId=host_a`

**Frontend sends:**
- Binary frames → raw PCM/WAV audio from the microphone
- `{ type: "request_suggestion" }` → triggers AI help
- `{ type: "ping" }` → keep-alive

**Frontend receives:**
- `connection_confirmed` → successful connect
- `transcription_update` → new transcript line (both hosts)
- `suggestion_incoming` → JSON header before audio (requesting host only)
- Binary frame → MP3 audio to play to earpiece (requesting host only)
- `session_ended` → session closed
- `error` → something went wrong

---

## Frontend Integration Notes

1. Connect WebSocket immediately after joining a session.
2. Send audio as binary frames every ~250ms from the Web Audio API.
3. Audio format: PCM or WAV, 16kHz, mono, 16-bit.
4. When `suggestion_incoming` JSON arrives, prepare your audio player — the binary MP3 frame arrives immediately after.
5. Route earpiece audio using `AudioContext.setSinkId()` with the earpiece device ID.
6. Show a loading spinner from when HELP is pressed until `suggestion_incoming` arrives.
7. Reconnect WebSocket up to 3 times on disconnect before showing an error.

---

## Production Checklist

- [ ] Replace in-memory `sessionStore.js` with Redis
- [ ] Add HTTPS / WSS (TLS termination via nginx or a load balancer)
- [ ] Set `NODE_ENV=production` in environment
- [ ] Set `FRONTEND_URL` to your actual frontend domain
- [ ] Add a process manager (PM2 or systemd)
- [ ] Set up log aggregation (Datadog, Logtail, etc.)
- [ ] Monitor OpenAI and ElevenLabs API usage and costs
