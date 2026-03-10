require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const config = require('./config');

// Routes
const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/sessions');
const transcriptRoutes = require('./routes/transcript');

// WebSocket
const { initWebSocket } = require('./websocket/handler');

// ─────────────────────────────────────────────────────────────────────────────
// App setup
// ─────────────────────────────────────────────────────────────────────────────

const app = express();

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: config.cors.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Request logging (dev only) ────────────────────────────────────────────────
if (config.isDev) {
  app.use((req, _res, next) => {
    console.log(`[HTTP] ${req.method} ${req.path}`);
    next();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────────────────────────────────────

// Health check — the React frontend can poll this to confirm the backend is up
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/v1/auth', authRoutes);
app.use('/v1/sessions', sessionRoutes);

// Transcript is nested under sessions: /v1/sessions/:sessionId/transcript
app.use('/v1/sessions/:sessionId/transcript', transcriptRoutes);

// ─────────────────────────────────────────────────────────────────────────────
// Global error handler
// Returns the standard error format from the API contract
// ─────────────────────────────────────────────────────────────────────────────

// 404 — route not found
app.use((_req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    code: 'NOT_FOUND',
  });
});

// 500 — unhandled errors
app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({
    error: 'An unexpected server error occurred',
    code: 'SERVER_ERROR',
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Start server
// WebSocket is attached to the same HTTP server so they share port 4000
// ─────────────────────────────────────────────────────────────────────────────

const server = http.createServer(app);

initWebSocket(server, app);

server.listen(config.port, () => {
  console.log('\n🎙  PodcastAI Backend running');
  console.log(`   HTTP  →  http://localhost:${config.port}`);
  console.log(`   WS    →  ws://localhost:${config.port}`);
  console.log(`   Env   →  ${config.nodeEnv}\n`);
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('\n[Server] SIGTERM received — shutting down gracefully');
  server.close(() => {
    console.log('[Server] Closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n[Server] SIGINT received — shutting down gracefully');
  server.close(() => {
    console.log('[Server] Closed');
    process.exit(0);
  });
});
