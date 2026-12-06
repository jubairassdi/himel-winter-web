const express = require('express');
const router = express.Router();
const {
  verifyPassword,
  createAdminToken,
  requireAdminAuth
} = require('../middleware/adminAuth');

const LOGIN_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const LOGIN_RATE_LIMIT_MAX = Number(process.env.ADMIN_LOGIN_RATE_LIMIT_MAX) || 20;
const loginRateLimitStore = new Map();

function loginRateLimiter(req, res, next) {
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const windowStart = now - LOGIN_RATE_LIMIT_WINDOW_MS;
  let timestamps = loginRateLimitStore.get(ip) || [];
  timestamps = timestamps.filter(ts => ts > windowStart);

  if (timestamps.length >= LOGIN_RATE_LIMIT_MAX) {
    loginRateLimitStore.set(ip, timestamps);
    const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + LOGIN_RATE_LIMIT_WINDOW_MS - now) / 1000));
    res.set('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      success: false,
      message: 'অনেক বেশি লগইন চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
    });
  }

  timestamps.push(now);
  loginRateLimitStore.set(ip, timestamps);
  if (loginRateLimitStore.size > 1000) {
    for (const [key, list] of loginRateLimitStore.entries()) {
      const active = list.filter(ts => ts > windowStart);
      if (active.length === 0) loginRateLimitStore.delete(key);
      else loginRateLimitStore.set(key, active);
    }
  }
  next();
}

// POST /api/admin/login
router.post('/login', loginRateLimiter, (req, res) => {
  const password = req.body && req.body.password;
  if (typeof password !== 'string' || password.trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড প্রদান করুন।'
    });
  }

  if (!verifyPassword(password)) {
    return res.status(401).json({
      success: false,
      message: 'ভুল পাসওয়ার্ড। অনুগ্রহ করে সঠিক অ্যাডমিন পাসওয়ার্ড দিন।'
    });
  }

  const { token, expiresAt } = createAdminToken();
  return res.json({
    success: true,
    message: 'লগইন সফল হয়েছে!',
    token,
    expiresAt
  });
});

// GET /api/admin/verify
router.get('/verify', requireAdminAuth, (req, res) => {
  res.json({
    success: true,
    authenticated: true,
    expiresAt: new Date(req.admin.exp).toISOString()
  });
});

// POST /api/admin/logout
router.post('/logout', (req, res) => {
  res.json({
    success: true,
    message: 'সফলভাবে লগআউট হয়েছে।'
  });
});

module.exports = router;
