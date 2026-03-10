const jwt = require('jsonwebtoken');
const config = require('../config');
const store = require('../store/sessionStore');

// ─────────────────────────────────────────────────────────────────────────────
// HTTP Auth Middleware
// Verifies the JWT Bearer token on every protected route.
// Attaches req.user = { userId, email, hostId } on success.
// ─────────────────────────────────────────────────────────────────────────────

function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authorization header missing or malformed',
        code: 'AUTH_MISSING',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret);

    // Confirm the user still exists in our store
    const user = store.getUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        error: 'User not found',
        code: 'AUTH_USER_NOT_FOUND',
      });
    }

    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      hostId: decoded.hostId || null,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token has expired. Please log in again.',
        code: 'AUTH_TOKEN_EXPIRED',
      });
    }
    return res.status(401).json({
      error: 'Invalid token',
      code: 'AUTH_TOKEN_INVALID',
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// WebSocket Token Verifier
// Used in the WebSocket upgrade handler — not Express middleware.
// Returns decoded payload or throws.
// ─────────────────────────────────────────────────────────────────────────────

function verifyWsToken(token) {
  const decoded = jwt.verify(token, config.jwt.secret);
  const user = store.getUserById(decoded.userId);
  if (!user) throw new Error('User not found');
  return decoded;
}

module.exports = { requireAuth, verifyWsToken };
