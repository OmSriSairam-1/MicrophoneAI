const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const store = require('../store/sessionStore');

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────────
// Helper — generate both access and refresh tokens for a user
// ─────────────────────────────────────────────────────────────────────────────

function generateTokens(user) {
  const payload = {
    userId: user.userId,
    email: user.email,
  };

  const token = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

  const refreshToken = jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  });

  return { token, refreshToken };
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /v1/auth/register
// ─────────────────────────────────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        error: 'name, email, and password are all required',
        code: 'VALIDATION_ERROR',
        field: !name ? 'name' : !email ? 'email' : 'password',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters',
        code: 'VALIDATION_ERROR',
        field: 'password',
      });
    }

    // Check email not already registered
    if (store.getUserByEmail(email)) {
      return res.status(400).json({
        error: 'An account with this email already exists',
        code: 'EMAIL_IN_USE',
        field: 'email',
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    const user = {
      userId: `user_${uuidv4()}`,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    store.createUser(user);

    return res.status(201).json({
      userId: user.userId,
      name: user.name,
      email: user.email,
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ error: 'Registration failed', code: 'SERVER_ERROR' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /v1/auth/login
// ─────────────────────────────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'email and password are required',
        code: 'VALIDATION_ERROR',
      });
    }

    const user = store.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
        code: 'AUTH_INVALID_CREDENTIALS',
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({
        error: 'Invalid email or password',
        code: 'AUTH_INVALID_CREDENTIALS',
      });
    }

    const { token, refreshToken } = generateTokens(user);

    return res.status(200).json({
      token,
      refreshToken,
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Login failed', code: 'SERVER_ERROR' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /v1/auth/refresh
// ─────────────────────────────────────────────────────────────────────────────

router.post('/refresh', (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        error: 'refreshToken is required',
        code: 'VALIDATION_ERROR',
      });
    }

    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);
    const user = store.getUserById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        error: 'User not found',
        code: 'AUTH_USER_NOT_FOUND',
      });
    }

    const { token, refreshToken: newRefreshToken } = generateTokens(user);

    return res.status(200).json({ token, refreshToken: newRefreshToken });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Refresh token has expired. Please log in again.',
        code: 'AUTH_REFRESH_EXPIRED',
      });
    }
    return res.status(401).json({
      error: 'Invalid refresh token',
      code: 'AUTH_REFRESH_INVALID',
    });
  }
});

module.exports = router;
