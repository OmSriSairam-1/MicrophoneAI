require('dotenv').config();

// ─────────────────────────────────────────────────────────────────────────────
// Central config — all env variables are validated and accessed from here.
// The app will refuse to start if any required variable is missing.
// ─────────────────────────────────────────────────────────────────────────────

const required = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'OPENAI_API_KEY',
  'ELEVENLABS_API_KEY',
];

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`\n❌  Missing required environment variables:\n   ${missing.join('\n   ')}`);
  console.error('\n   Copy .env.example to .env and fill in your keys.\n');
  process.exit(1);
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') === 'development',

  jwt: {
    secret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: 'gpt-4',
    whisperModel: 'whisper-1',
  },

  elevenlabs: {
    apiKey: process.env.ELEVENLABS_API_KEY,
    voiceId: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
  },

  cors: {
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  },

  ai: {
    contextLines: parseInt(process.env.AI_CONTEXT_LINES, 10) || 20,
  },

  rateLimit: {
    suggestWindowMs: parseInt(process.env.SUGGEST_RATE_LIMIT_WINDOW_MS, 10) || 10000,
    suggestMax: parseInt(process.env.SUGGEST_RATE_LIMIT_MAX, 10) || 1,
  },
};
