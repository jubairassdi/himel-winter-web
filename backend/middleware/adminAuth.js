const crypto = require('crypto');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || '10594042';
}

function getTokenSecret() {
  const extra = process.env.ADMIN_TOKEN_SECRET || 'himel-winter-admin-secret';
  return `himel-admin-token-v1:${extra}:${getAdminPassword()}`;
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function verifyPassword(provided) {
  if (typeof provided !== 'string' || provided.length === 0) {
    return false;
  }
  const expectedBuf = sha256Buffer(getAdminPassword());
  const providedBuf = sha256Buffer(provided);
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function createAdminToken(ttlMs = TOKEN_TTL_MS) {
  const now = Date.now();
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + ttlMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', getTokenSecret()).update(payloadB64).digest('base64url');
  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: new Date(payload.exp).toISOString()
  };
}

function verifyAdminToken(token) {
  if (typeof token !== 'string' || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;
  const expectedSigB64 = crypto.createHmac('sha256', getTokenSecret()).update(payloadB64).digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'admin') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function extractBearerToken(req) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (typeof authHeader !== 'string') return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function requireAdminAuth(req, res, next) {
  const token = extractBearerToken(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    return res.status(401).json({
      success: false,
      message: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড দিয়ে লগইন করুন।'
    });
  }
  req.admin = payload;
  return next();
}

module.exports = {
  getAdminPassword,
  verifyPassword,
  createAdminToken,
  verifyAdminToken,
  extractBearerToken,
  requireAdminAuth
};
