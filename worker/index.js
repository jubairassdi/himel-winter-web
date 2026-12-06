/**
 * HIMEL Winter Clothing Store - Cloudflare Worker + D1 (SQLite) API
 */

const DISALLOWED_IMAGE_KEYWORDS_EN = /\b(women|womens|woman|womans|female|females|girl|girls|lady|ladies|model-f|face|faces|head|heads|headshot|portrait|portraits|facial|selfie)\b/i;
const DISALLOWED_IMAGE_KEYWORDS_BN = /(\u09ae\u09b9\u09bf\u09b2\u09be|\u09a8\u09be\u09b0\u09c0|\u09ae\u09c7\u09af\u09bc\u09c7|\u09ae\u09c7\u09df\u09c7|\u09b2\u09c7\u09a1\u09bf|\u09b2\u09c7\u09a1\u09bf\u09b8|\u09b2\u09c7\u09a1\u09bf\u099c|\u09b0\u09ae\u09a3\u09c0|\u0995\u09c1\u09b0\u09cd\u09a4\u09bf|\u09ae\u09c1\u0996|\u09ae\u09be\u09a5\u09be|\u099a\u09c7\u09b9\u09be\u09b0\u09be|\u09ae\u09c1\u0996\u09ae\u09a3\u09cd\u09a1\u09b2|\u09aa\u09cd\u09b0\u09a4\u09bf\u0995\u09c3\u09a4\u09bf|\u09b8\u09c7\u09b2\u09ab\u09bf)/;
const DISALLOWED_CONTEXT_KEYWORDS_EN = /\b(women|womens|woman|womans|female|females|girl|girls|lady|ladies|she|her)\b/i;
const DISALLOWED_CONTEXT_KEYWORDS_BN = /(\u09ae\u09b9\u09bf\u09b2\u09be|\u09a8\u09be\u09b0\u09c0|\u09ae\u09c7\u09af\u09bc\u09c7|\u09ae\u09c7\u09df\u09c7|\u09b2\u09c7\u09a1\u09bf|\u09b2\u09c7\u09a1\u09bf\u09b8|\u09b2\u09c7\u09a1\u09bf\u099c|\u09b0\u09ae\u09a3\u09c0|\u0995\u09c1\u09b0\u09cd\u09a4\u09bf)/;
const DISALLOWED_FACE_KEYWORDS_EN = /\b(face|faces|head|heads|portrait|portraits|headshot|headshots|facial|selfie|selfies)\b/i;
const DISALLOWED_FACE_KEYWORDS_BN = /(\u09ae\u09c1\u0996|\u09ae\u09be\u09a5\u09be|\u099a\u09c7\u09b9\u09be\u09b0\u09be|\u09ae\u09c1\u0996\u09ae\u09a3\u09cd\u09a1\u09b2|\u09aa\u09cd\u09b0\u09a4\u09bf\u0995\u09c3\u09a4\u09bf|\u09b8\u09c7\u09b2\u09ab\u09bf)/;

const DISALLOWED_STOCK_IDS = [
  'photo-1509967419530-da38b4704bc6',
  'photo-1539571696357-5a69c17a67c6',
  'photo-1514866726862-0f081731e63f',
  'photo-1617137984095-74e4e5e3613f',
  'photo-1470071131384-001b85755536',
  'photo-1569664605474-34544575faea',
  'photo-1500625597061-d472abd2afbb',
  'photo-1529946825183-536c6317f60e'
];

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const ALLOWED_PAYMENT_METHODS = ['Cash on Delivery', 'bKash / Nagad'];

const ORDER_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const ORDER_RATE_LIMIT_MAX = 30;
const orderRateLimitStore = new Map();

const LOGIN_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const LOGIN_RATE_LIMIT_MAX = 20;
const loginRateLimitStore = new Map();
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function getAdminPassword(env) {
  return (env && env.ADMIN_PASSWORD) ? String(env.ADMIN_PASSWORD) : '10594042';
}

function getTokenSecret(env) {
  const extra = (env && env.ADMIN_TOKEN_SECRET) ? String(env.ADMIN_TOKEN_SECRET) : 'himel-winter-admin-secret';
  return `himel-admin-token-v1:${extra}:${getAdminPassword(env)}`;
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyAdminPassword(provided, env) {
  if (typeof provided !== 'string' || provided.length === 0) return false;
  const enc = new TextEncoder();
  const [expectedHash, providedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(getAdminPassword(env))),
    crypto.subtle.digest('SHA-256', enc.encode(provided))
  ]);
  const a = new Uint8Array(expectedHash);
  const b = new Uint8Array(providedHash);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret, usages) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages
  );
}

async function createAdminToken(env, ttlMs = ADMIN_TOKEN_TTL_MS) {
  const now = Date.now();
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + ttlMs
  };
  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getTokenSecret(env), ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: new Date(payload.exp).toISOString()
  };
}

async function verifyAdminToken(token, env) {
  if (typeof token !== 'string' || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payloadB64, sigB64] = parts;
  try {
    const enc = new TextEncoder();
    const sigBytes = fromBase64Url(sigB64);
    const key = await importHmacKey(getTokenSecret(env), ['verify']);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadB64));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    if (!payload || payload.role !== 'admin') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

async function requireWorkerAdminAuth(request, env, jsonResponse) {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  const payload = await verifyAdminToken(token, env);
  if (!payload) {
    return jsonResponse({
      success: false,
      message: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড দিয়ে লগইন করুন।'
    }, 401);
  }
  return null;
}

function checkLoginRateLimit(ipKey) {
  const now = Date.now();
  const windowStart = now - LOGIN_RATE_LIMIT_WINDOW_MS;
  let timestamps = loginRateLimitStore.get(ipKey) || [];
  timestamps = timestamps.filter(ts => ts > windowStart);
  if (timestamps.length >= LOGIN_RATE_LIMIT_MAX) {
    loginRateLimitStore.set(ipKey, timestamps);
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + LOGIN_RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  loginRateLimitStore.set(ipKey, timestamps);
  if (loginRateLimitStore.size > 1000) {
    for (const [key, list] of loginRateLimitStore.entries()) {
      const active = list.filter(ts => ts > windowStart);
      if (active.length === 0) loginRateLimitStore.delete(key);
      else loginRateLimitStore.set(key, active);
    }
  }
  return { allowed: true };
}

function checkOrderRateLimit(ipKey) {
  const now = Date.now();
  const windowStart = now - ORDER_RATE_LIMIT_WINDOW_MS;
  let timestamps = orderRateLimitStore.get(ipKey) || [];
  timestamps = timestamps.filter(ts => ts > windowStart);
  if (timestamps.length >= ORDER_RATE_LIMIT_MAX) {
    orderRateLimitStore.set(ipKey, timestamps);
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + ORDER_RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  orderRateLimitStore.set(ipKey, timestamps);
  if (orderRateLimitStore.size > 1000) {
    for (const [key, list] of orderRateLimitStore.entries()) {
      const active = list.filter(ts => ts > windowStart);
      if (active.length === 0) orderRateLimitStore.delete(key);
      else orderRateLimitStore.set(key, active);
    }
  }
  return { allowed: true };
}

function isSafeImageSource(rawStr) {
  const str = String(rawStr || '').trim();
  if (!str) return true;
  if (/[\x00-\x1f\x7f<>"'`]/.test(str)) {
    return false;
  }
  if (/^data:/i.test(str)) {
    return SAFE_DATA_IMAGE_REGEX.test(str);
  }
  if (/^https?:\/\//i.test(str)) {
    try {
      const parsed = new URL(str);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }
  if (str.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(str)) {
    return false;
  }
  if (str.includes('..') || str.includes('\\')) {
    return false;
  }
  const cleanRel = str.replace(/^\/+/, '').split(/[?#]/)[0].toLowerCase();
  if (cleanRel.endsWith('.svg') && cleanRel !== 'assets/images/placeholder.svg') {
    return false;
  }
  return true;
}

function validateProductImageSafety(imageStr, context = {}) {
  const fullContext = ((context.name || '') + ' ' + (context.nameEn || '') + ' ' + (context.description || '') + ' ' + (context.category || '') + ' ' + (context.badge || '') + ' ' + (Array.isArray(context.tags) ? context.tags.join(' ') : (context.tags || ''))).toLowerCase();
  const normalizedContext = fullContext.replace(/[_\-+%./\\?&=]/g, ' ');

  if (DISALLOWED_CONTEXT_KEYWORDS_EN.test(normalizedContext) || DISALLOWED_CONTEXT_KEYWORDS_BN.test(fullContext)) {
    return {
      valid: false,
      error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা নারী মডেলের পোশাক প্রদর্শন ও বিবরণ সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র পুরুষ ও সাধারণ শীতবস্ত্র অনুমোদিত।'
    };
  }

  if (DISALLOWED_FACE_KEYWORDS_EN.test(normalizedContext) || DISALLOWED_FACE_KEYWORDS_BN.test(fullContext)) {
    return {
      valid: false,
      error: 'এই প্ল্যাটফর্মে মানুষের মুখ, মাথা বা পোট্রেট ছবি ও বিবরণ সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র হেডলেস, ফ্ল্যাট-লে বা হ্যাঙ্গার পোশাক অনুমোদিত।'
    };
  }

  if (imageStr) {
    const rawStr = String(imageStr).trim();
    if (!isSafeImageSource(rawStr)) {
      return {
        valid: false,
        error: 'অবৈধ বা অনিরাপদ ইমেজ URL অথবা ফরম্যাট। শুধুমাত্র http(s), নিরাপদ data:image (JPG, PNG, WEBP, GIF, AVIF) অথবা লোকাল অ্যাসেট পাথ অনুমোদিত।'
      };
    }

    for (const id of DISALLOWED_STOCK_IDS) {
      if (rawStr.toLowerCase().includes(id.toLowerCase())) {
        return {
          valid: false,
          error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা মানুষের মুখের ছবি ব্যবহার সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র ফ্যাব্রিক, হ্যাঙ্গার, ফ্ল্যাট-লে বা হেডলেস পোশাকের ছবি অনুমোদিত।'
        };
      }
    }

    if (!/^data:image\//i.test(rawStr)) {
      const normalizedStr = rawStr.toLowerCase().replace(/[_\-+%./\\?&=]/g, ' ');
      if (DISALLOWED_IMAGE_KEYWORDS_EN.test(normalizedStr) || DISALLOWED_IMAGE_KEYWORDS_BN.test(rawStr)) {
        return {
          valid: false,
          error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা মানুষের মুখের ছবি ব্যবহার সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র ফ্যাব্রিক, হ্যাঙ্গার, ফ্ল্যাট-লে বা হেডলেস পোশাকের ছবি অনুমোদিত।'
        };
      }
    }
  }

  return { valid: true };
}

function normalizeProductImage(img) {
  if (!img || !String(img).trim()) {
    return 'assets/images/placeholder.svg';
  }
  let str = String(img).trim();
  const safety = validateProductImageSafety(str);
  if (!safety.valid) {
    return 'assets/images/placeholder.svg';
  }
  if (/^(https?:\/\/|data:image\/)/i.test(str)) {
    return str;
  }
  if (str.startsWith('/')) {
    str = str.replace(/^\/+/, '');
  }
  return str;
}

function getEffectivePrice(p) {
  if (typeof p.salePrice === 'number' && p.salePrice >= 0 && p.salePrice < p.price) {
    return p.salePrice;
  }
  return typeof p.price === 'number' ? p.price : 0;
}

function normalizeBanglaNumbers(str) {
  const bd = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  return String(str ?? '').replace(/[০-৯]/g, d => bd[d]);
}

function safeParseJsonArray(str, fallback = []) {
  if (Array.isArray(str)) return str;
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function mapProductRow(row) {
  if (!row) return null;
  const product = {
    id: row.id,
    name: row.name,
    nameEn: row.nameEn || '',
    category: row.category || 'jackets',
    price: Number(row.price) || 0,
    salePrice: Number(row.salePrice) || 0,
    description: row.description || '',
    image: normalizeProductImage(row.image),
    sizes: safeParseJsonArray(row.sizes, ['M', 'L', 'XL']),
    colors: safeParseJsonArray(row.colors, ['Standard']),
    stock: Number(row.stock) || 0,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : 5.0,
    reviewsCount: row.reviewsCount !== null && row.reviewsCount !== undefined ? Number(row.reviewsCount) : 0,
    isFeatured: Boolean(row.isFeatured),
    badge: row.badge || '',
    createdAt: row.createdAt
  };
  if (row.updatedAt) product.updatedAt = row.updatedAt;
  return product;
}

function mapOrderRow(orderRow, itemRows) {
  if (!orderRow) return null;
  const order = {
    id: orderRow.id,
    customer: {
      name: orderRow.customerName,
      phone: orderRow.customerPhone,
      address: orderRow.customerAddress,
      district: orderRow.customerDistrict,
      notes: orderRow.customerNotes || ''
    },
    items: (itemRows || []).map(item => {
      const mapped = {
        productId: item.productId,
        name: item.name,
        price: Number(item.price) || 0,
        size: item.size || 'Free Size',
        color: item.color || 'Standard',
        quantity: Number(item.quantity) || 1,
        itemTotal: Number(item.itemTotal) || 0
      };
      if (item.image) mapped.image = item.image;
      return mapped;
    }),
    subtotal: Number(orderRow.subtotal) || 0,
    discount: Number(orderRow.discount) || 0,
    couponCode: orderRow.couponCode || '',
    deliveryFee: Number(orderRow.deliveryFee) || 0,
    total: Number(orderRow.total) || 0,
    paymentMethod: orderRow.paymentMethod || 'Cash on Delivery',
    status: orderRow.status || 'Pending',
    createdAt: orderRow.createdAt
  };
  if (orderRow.updatedAt) order.updatedAt = orderRow.updatedAt;
  return order;
}

function isAllowedOrigin(origin, requestOrigin) {
  if (!origin) return true;
  if (requestOrigin && origin === requestOrigin) return true;
  if (origin === 'https://winter-collection.jubair-assdi.workers.dev') return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function getCorsHeaders(origin, requestOrigin) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin'
  };
  if (origin && isAllowedOrigin(origin, requestOrigin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function buildJsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders
    }
  });
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch (_) {
    const err = new Error('অনুরোধের ডেটা ফরম্যাট সঠিক নয় (Invalid JSON payload)।');
    err.status = 400;
    throw err;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = request.headers.get('Origin');
    const corsHeaders = getCorsHeaders(origin, url.origin);
    const jsonResponse = (data, status = 200, extra = {}) => buildJsonResponse(data, status, { ...corsHeaders, ...extra });

    if (path.startsWith('/api')) {
      if (origin && !isAllowedOrigin(origin, url.origin)) {
        return buildJsonResponse({
          success: false,
          message: 'অননুমোদিত অরিজিন (CORS origin not allowed)।'
        }, 403, { Vary: 'Origin' });
      }

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      if (!env.DB) {
        return jsonResponse({ success: false, message: 'D1 database binding (DB) is not configured.' }, 500);
      }

      try {
        // Health check
        if (path === '/api/health' && request.method === 'GET') {
          return jsonResponse({
            status: 'ok',
            timestamp: new Date().toISOString(),
            service: 'Himel Winter Clothing API',
            database: 'cloudflare-d1'
          });
        }

        // POST /api/admin/login
        if (path === '/api/admin/login' && request.method === 'POST') {
          const clientIp = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
          const rateCheck = checkLoginRateLimit(clientIp.split(',')[0].trim());
          if (!rateCheck.allowed) {
            return jsonResponse({
              success: false,
              message: 'অনেক বেশি লগইন চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            }, 429, { 'Retry-After': String(rateCheck.retryAfterSec) });
          }

          const body = await parseJsonBody(request);
          const password = body && body.password;
          if (typeof password !== 'string' || password.trim() === '') {
            return jsonResponse({
              success: false,
              message: 'অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড প্রদান করুন।'
            }, 400);
          }

          const ok = await verifyAdminPassword(password, env);
          if (!ok) {
            return jsonResponse({
              success: false,
              message: 'ভুল পাসওয়ার্ড। অনুগ্রহ করে সঠিক অ্যাডমিন পাসওয়ার্ড দিন।'
            }, 401);
          }

          const { token, expiresAt } = await createAdminToken(env);
          return jsonResponse({
            success: true,
            message: 'লগইন সফল হয়েছে!',
            token,
            expiresAt
          });
        }

        // GET /api/admin/verify
        if (path === '/api/admin/verify' && request.method === 'GET') {
          const authHeader = request.headers.get('Authorization') || '';
          const match = authHeader.match(/^Bearer\s+(.+)$/i);
          const token = match ? match[1].trim() : '';
          const payload = await verifyAdminToken(token, env);
          if (!payload) {
            return jsonResponse({
              success: false,
              message: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড দিয়ে লগইন করুন।'
            }, 401);
          }
          return jsonResponse({
            success: true,
            authenticated: true,
            expiresAt: new Date(payload.exp).toISOString()
          });
        }

        // POST /api/admin/logout
        if (path === '/api/admin/logout' && request.method === 'POST') {
          return jsonResponse({
            success: true,
            message: 'সফলভাবে লগআউট হয়েছে।'
          });
        }

        // GET /api/products
        if (path === '/api/products' && request.method === 'GET') {
          const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY rowid ASC').all();
          let products = (results || []).map(mapProductRow);

          const category = url.searchParams.get('category');
          const search = url.searchParams.get('search');
          const featured = url.searchParams.get('featured');
          const minPrice = url.searchParams.get('minPrice');
          const maxPrice = url.searchParams.get('maxPrice');
          const sort = url.searchParams.get('sort');

          if (category && category !== 'all') {
            products = products.filter(p => p.category && p.category.toLowerCase() === category.toLowerCase());
          }

          if (search) {
            const s = search.toLowerCase().trim();
            products = products.filter(p =>
              (p.id && p.id.toLowerCase().includes(s)) ||
              (p.name && p.name.toLowerCase().includes(s)) ||
              (p.nameEn && p.nameEn.toLowerCase().includes(s)) ||
              (p.description && p.description.toLowerCase().includes(s)) ||
              (p.category && p.category.toLowerCase().includes(s)) ||
              (p.badge && p.badge.toLowerCase().includes(s))
            );
          }

          if (featured === 'true') {
            products = products.filter(p => p.isFeatured === true);
          }

          if (minPrice !== null && minPrice !== '') {
            const min = parseFloat(minPrice);
            if (!isNaN(min)) products = products.filter(p => getEffectivePrice(p) >= min);
          }

          if (maxPrice !== null && maxPrice !== '') {
            const max = parseFloat(maxPrice);
            if (!isNaN(max)) products = products.filter(p => getEffectivePrice(p) <= max);
          }

          if (sort === 'featured') {
            products.sort((a, b) => {
              if (b.isFeatured !== a.isFeatured) return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
              return (b.rating || 0) - (a.rating || 0);
            });
          } else if (sort === 'price-asc') {
            products.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
          } else if (sort === 'price-desc') {
            products.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
          } else if (sort === 'rating') {
            products.sort((a, b) => (b.rating || 0) - (a.rating || 0));
          } else if (sort === 'newest') {
            products.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
          }

          return jsonResponse({ success: true, count: products.length, data: products });
        }

        // POST /api/products
        if (path === '/api/products' && request.method === 'POST') {
          const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
          if (authErr) return authErr;
          const body = await parseJsonBody(request);
          const { name, price, salePrice, stock } = body;

          if (!name || String(name).trim() === '') {
            return jsonResponse({ success: false, message: 'পণ্যের নাম দেওয়া বাধ্যতামূলক।' }, 400);
          }
          const numPrice = parseFloat(price);
          if (price === undefined || isNaN(numPrice) || numPrice < 0) {
            return jsonResponse({ success: false, message: 'সঠিক মূল্য প্রদান করুন।' }, 400);
          }
          let finalSalePrice = numPrice;
          if (salePrice !== undefined && salePrice !== '' && salePrice !== null) {
            const numSalePrice = parseFloat(salePrice);
            if (isNaN(numSalePrice) || numSalePrice < 0) {
              return jsonResponse({ success: false, message: 'সঠিক ডিসকাউন্ট মূল্য প্রদান করুন।' }, 400);
            }
            if (numSalePrice > numPrice) {
              return jsonResponse({ success: false, message: 'ডিসকাউন্ট মূল্য সাধারণ মূল্যের চেয়ে বেশি হতে পারে না।' }, 400);
            }
            finalSalePrice = numSalePrice;
          }
          if (stock !== undefined && stock !== '' && stock !== null) {
            const numStock = Number(stock);
            if (isNaN(numStock) || !Number.isInteger(numStock) || numStock < 0) {
              return jsonResponse({ success: false, message: 'স্টক পরিমাণ ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।' }, 400);
            }
          }

          const safety = validateProductImageSafety(body.image, body);
          if (!safety.valid) {
            return jsonResponse({ success: false, message: safety.error }, 400);
          }

          const newProduct = {
            id: `prod-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
            name: String(name).trim(),
            nameEn: body.nameEn ? String(body.nameEn).trim() : '',
            category: body.category ? String(body.category).trim() : 'jackets',
            price: numPrice,
            salePrice: finalSalePrice,
            description: body.description ? String(body.description).trim() : '',
            image: normalizeProductImage(body.image),
            sizes: Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : ['M', 'L', 'XL'],
            colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : ['Standard'],
            stock: Math.max(0, parseInt(body.stock, 10) || 0),
            rating: body.rating !== undefined && !isNaN(parseFloat(body.rating)) ? Math.max(0, Math.min(5, parseFloat(body.rating))) : 5.0,
            reviewsCount: body.reviewsCount !== undefined && !isNaN(parseInt(body.reviewsCount, 10)) ? Math.max(0, parseInt(body.reviewsCount, 10)) : 0,
            isFeatured: Boolean(body.isFeatured),
            badge: body.badge ? String(body.badge).trim() : '',
            createdAt: new Date().toISOString()
          };

          await env.DB.prepare(`
            INSERT INTO products (
              id, name, nameEn, category, price, salePrice, description, image,
              sizes, colors, stock, rating, reviewsCount, isFeatured, badge, createdAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            newProduct.id, newProduct.name, newProduct.nameEn, newProduct.category,
            newProduct.price, newProduct.salePrice, newProduct.description, newProduct.image,
            JSON.stringify(newProduct.sizes), JSON.stringify(newProduct.colors),
            newProduct.stock, newProduct.rating, newProduct.reviewsCount,
            newProduct.isFeatured ? 1 : 0, newProduct.badge, newProduct.createdAt
          ).run();

          return jsonResponse({ success: true, message: 'পণ্যটি সফলভাবে যুক্ত করা হয়েছে।', data: newProduct }, 201);
        }

        // /api/products/:id
        const productMatch = path.match(/^\/api\/products\/([^/]+)$/);
        if (productMatch) {
          const prodId = decodeURIComponent(productMatch[1]);

          if (request.method === 'GET') {
            const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(prodId).first();
            if (!row) {
              return jsonResponse({ success: false, message: 'পণ্যটি খুঁজে পাওয়া যায়নি।' }, 404);
            }
            return jsonResponse({ success: true, data: mapProductRow(row) });
          }

          if (request.method === 'PUT') {
            const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
            if (authErr) return authErr;
            const existingRow = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(prodId).first();
            if (!existingRow) {
              return jsonResponse({ success: false, message: 'হালনাগাদ করার জন্য পণ্যটি পাওয়া যায়নি।' }, 404);
            }
            const existing = mapProductRow(existingRow);
            const body = await parseJsonBody(request);

            if (body.name !== undefined && String(body.name).trim() === '') {
              return jsonResponse({ success: false, message: 'পণ্যের নাম খালি রাখা যাবে না।' }, 400);
            }

            let effectivePrice = existing.price;
            if (body.price !== undefined) {
              const numPrice = parseFloat(body.price);
              if (isNaN(numPrice) || numPrice < 0) {
                return jsonResponse({ success: false, message: 'সঠিক মূল্য প্রদান করুন।' }, 400);
              }
              effectivePrice = numPrice;
            }

            let newSalePrice = existing.salePrice;
            if (body.salePrice !== undefined) {
              if (body.salePrice === '' || body.salePrice === null) {
                newSalePrice = effectivePrice;
              } else {
                const numSalePrice = parseFloat(body.salePrice);
                if (isNaN(numSalePrice) || numSalePrice < 0) {
                  return jsonResponse({ success: false, message: 'সঠিক ডিসকাউন্ট মূল্য প্রদান করুন।' }, 400);
                }
                if (numSalePrice > effectivePrice) {
                  return jsonResponse({ success: false, message: 'ডিসকাউন্ট মূল্য সাধারণ মূল্যের চেয়ে বেশি হতে পারে না।' }, 400);
                }
                newSalePrice = numSalePrice;
              }
            } else if (effectivePrice < existing.salePrice) {
              newSalePrice = effectivePrice;
            }

            if (body.stock !== undefined && body.stock !== '' && body.stock !== null) {
              const numStock = Number(body.stock);
              if (isNaN(numStock) || !Number.isInteger(numStock) || numStock < 0) {
                return jsonResponse({ success: false, message: 'স্টক পরিমাণ ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।' }, 400);
              }
            }

            const targetImage = body.image !== undefined ? body.image : existing.image;
            const safety = validateProductImageSafety(targetImage, {
              name: body.name !== undefined ? body.name : existing.name,
              nameEn: body.nameEn !== undefined ? body.nameEn : existing.nameEn,
              description: body.description !== undefined ? body.description : existing.description,
              category: body.category !== undefined ? body.category : existing.category,
              badge: body.badge !== undefined ? body.badge : existing.badge,
              tags: body.tags !== undefined ? body.tags : existing.tags
            });
            if (!safety.valid) {
              return jsonResponse({ success: false, message: safety.error }, 400);
            }

            const updated = {
              ...existing,
              name: body.name !== undefined ? String(body.name).trim() : existing.name,
              nameEn: body.nameEn !== undefined ? String(body.nameEn).trim() : existing.nameEn,
              category: body.category !== undefined ? String(body.category).trim() : existing.category,
              price: effectivePrice,
              salePrice: newSalePrice,
              description: body.description !== undefined ? String(body.description).trim() : existing.description,
              image: body.image !== undefined ? normalizeProductImage(body.image) : existing.image,
              sizes: Array.isArray(body.sizes) ? body.sizes : existing.sizes,
              colors: Array.isArray(body.colors) ? body.colors : existing.colors,
              stock: body.stock !== undefined ? Math.max(0, parseInt(body.stock, 10) || 0) : existing.stock,
              rating: body.rating !== undefined && !isNaN(parseFloat(body.rating)) ? Math.max(0, Math.min(5, parseFloat(body.rating))) : existing.rating,
              reviewsCount: body.reviewsCount !== undefined && !isNaN(parseInt(body.reviewsCount, 10)) ? Math.max(0, parseInt(body.reviewsCount, 10)) : existing.reviewsCount,
              isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.isFeatured,
              badge: body.badge !== undefined ? String(body.badge).trim() : existing.badge,
              updatedAt: new Date().toISOString()
            };

            await env.DB.prepare(`
              UPDATE products SET
                name = ?, nameEn = ?, category = ?, price = ?, salePrice = ?, description = ?,
                image = ?, sizes = ?, colors = ?, stock = ?, rating = ?, reviewsCount = ?,
                isFeatured = ?, badge = ?, updatedAt = ?
              WHERE id = ?
            `).bind(
              updated.name, updated.nameEn, updated.category, updated.price, updated.salePrice,
              updated.description, updated.image, JSON.stringify(updated.sizes), JSON.stringify(updated.colors),
              updated.stock, updated.rating, updated.reviewsCount, updated.isFeatured ? 1 : 0,
              updated.badge, updated.updatedAt, prodId
            ).run();

            return jsonResponse({ success: true, message: 'পণ্যটি সফলভাবে হালনাগাদ করা হয়েছে।', data: updated });
          }

          if (request.method === 'DELETE') {
            const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
            if (authErr) return authErr;
            const res = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(prodId).run();
            const changes = res?.meta?.changes ?? 0;
            if (changes === 0) {
              return jsonResponse({ success: false, message: 'মুছে ফেলার জন্য পণ্যটি পাওয়া যায়নি।' }, 404);
            }
            return jsonResponse({ success: true, message: 'পণ্যটি সফলভাবে ডিলিট করা হয়েছে।' });
          }
        }

        // GET /api/orders
        if (path === '/api/orders' && request.method === 'GET') {
          const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
          if (authErr) return authErr;
          const { results: orderRows } = await env.DB.prepare('SELECT * FROM orders ORDER BY createdAt DESC').all();
          const { results: itemRows } = await env.DB.prepare('SELECT * FROM order_items ORDER BY id ASC').all();
          const itemsByOrder = {};
          for (const item of (itemRows || [])) {
            if (!itemsByOrder[item.orderId]) itemsByOrder[item.orderId] = [];
            itemsByOrder[item.orderId].push(item);
          }
          const orders = (orderRows || []).map(r => mapOrderRow(r, itemsByOrder[r.id] || []));
          return jsonResponse({ success: true, count: orders.length, data: orders });
        }

        // POST /api/orders
        if (path === '/api/orders' && request.method === 'POST') {
          const clientIp = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
          const rateCheck = checkOrderRateLimit(clientIp.split(',')[0].trim());
          if (!rateCheck.allowed) {
            return jsonResponse({
              success: false,
              message: 'অনেক বেশি অর্ডার অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            }, 429, { 'Retry-After': String(rateCheck.retryAfterSec) });
          }

          const body = await parseJsonBody(request);
          const { customer, items, couponCode = '' } = body;

          let paymentMethod = 'Cash on Delivery';
          if (body.paymentMethod !== undefined && body.paymentMethod !== null && String(body.paymentMethod).trim() !== '') {
            const candidateMethod = String(body.paymentMethod).trim();
            if (!ALLOWED_PAYMENT_METHODS.includes(candidateMethod)) {
              return jsonResponse({
                success: false,
                message: `অবৈধ পেমেন্ট মেথড। অনুমোদিত পেমেন্ট মেথড: ${ALLOWED_PAYMENT_METHODS.join(', ')}`
              }, 400);
            }
            paymentMethod = candidateMethod;
          }

          if (!customer || !customer.name || !String(customer.name).trim()) {
            return jsonResponse({ success: false, message: 'কাস্টমারের পূর্ণ নাম দেওয়া আবশ্যক।' }, 400);
          }
          if (!customer.phone) {
            return jsonResponse({ success: false, message: 'কাস্টমারের ফোন নম্বর দেওয়া আবশ্যক।' }, 400);
          }
          const rawPhone = normalizeBanglaNumbers(customer.phone).replace(/[\s-]/g, '');
          const normalizedPhone = rawPhone.replace(/^(?:\+?88|0088)?/, '');
          if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
            return jsonResponse({ success: false, message: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)।' }, 400);
          }
          if (!customer.address || !String(customer.address).trim()) {
            return jsonResponse({ success: false, message: 'কাস্টমারের সম্পূর্ণ ডেলিভারি ঠিকানা দেওয়া আবশ্যক।' }, 400);
          }
          if (!Array.isArray(items) || items.length === 0) {
            return jsonResponse({ success: false, message: 'অর্ডারে অন্তত একটি পণ্য থাকতে হবে।' }, 400);
          }
          if (items.length > 50) {
            return jsonResponse({ success: false, message: 'একটি অর্ডারে সর্বোচ্চ ৫০টি আইটেম যোগ করা যাবে।' }, 400);
          }

          const processedItems = [];
          const requiredStockMap = {};
          const productCache = {};
          let subtotal = 0;

          for (const item of items) {
            if (!item || typeof item !== 'object' || !item.productId) {
              return jsonResponse({ success: false, message: 'অর্ডারের প্রতিটি পণ্যের সঠিক তথ্য (productId) প্রদান করা আবশ্যক।' }, 400);
            }
            let product = productCache[item.productId];
            if (!product) {
              const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(item.productId).first();
              if (!row) {
                return jsonResponse({ success: false, message: `পণ্য আইডি ${item.productId} খুঁজে পাওয়া যায়নি।` }, 400);
              }
              product = mapProductRow(row);
              productCache[item.productId] = product;
            }

            const rawQty = normalizeBanglaNumbers(item.quantity).trim();
            const qty = Number(rawQty);
            if (isNaN(qty) || !Number.isInteger(qty) || qty <= 0) {
              return jsonResponse({ success: false, message: 'পণ্যের পরিমাণ অবশ্যই পূর্ণসংখ্যা (১ বা তার বেশি) হতে হবে।' }, 400);
            }

            requiredStockMap[product.id] = (requiredStockMap[product.id] || 0) + qty;
            const price = getEffectivePrice(product);
            const itemTotal = price * qty;
            subtotal += itemTotal;

            processedItems.push({
              productId: product.id,
              name: product.name,
              price,
              size: item.size || (product.sizes && product.sizes[0]) || 'Free Size',
              color: item.color || (product.colors && product.colors[0]) || 'Standard',
              quantity: qty,
              itemTotal,
              image: product.image
            });
          }

          for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
            const product = productCache[prodId];
            if (product.stock < totalNeeded) {
              return jsonResponse({
                success: false,
                message: `দুঃখিত, '${product.name}' পর্যাপ্ত স্টক নেই। বর্তমান স্টক: ${product.stock}, প্রয়োজন: ${totalNeeded}`
              }, 400);
            }
          }

          let discount = 0;
          let appliedCoupon = '';
          const cleanCoupon = String(couponCode || '').trim().toUpperCase();
          if (cleanCoupon === 'WINTER20') {
            discount = Math.round(subtotal * 0.20);
            appliedCoupon = 'WINTER20';
          } else if (cleanCoupon === 'WINTER10' || cleanCoupon === 'SHEET10') {
            discount = Math.round(subtotal * 0.10);
            appliedCoupon = cleanCoupon;
          } else if (cleanCoupon === 'FLAT100') {
            discount = Math.min(100, subtotal);
            appliedCoupon = 'FLAT100';
          }

          const isDhaka = /ঢাকা|dhaka/i.test(customer.district || '');
          const fee = isDhaka ? 60 : 120;
          const total = Math.max(0, subtotal - discount + fee);
          const orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

          const newOrder = {
            id: orderId,
            customer: {
              name: String(customer.name).trim(),
              phone: normalizedPhone,
              address: String(customer.address).trim(),
              district: customer.district ? String(customer.district).trim() : 'ঢাকা (Dhaka)',
              notes: customer.notes ? String(customer.notes).trim() : ''
            },
            items: processedItems,
            subtotal,
            discount,
            couponCode: appliedCoupon,
            deliveryFee: fee,
            total,
            paymentMethod,
            status: 'Pending',
            createdAt: new Date().toISOString()
          };

          const statements = [];
          for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
            statements.push(
              env.DB.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').bind(totalNeeded, prodId)
            );
          }
          statements.push(
            env.DB.prepare(`
              INSERT INTO orders (
                id, customerName, customerPhone, customerAddress, customerDistrict, customerNotes,
                subtotal, discount, couponCode, deliveryFee, total, paymentMethod, status, createdAt
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).bind(
              newOrder.id, newOrder.customer.name, newOrder.customer.phone, newOrder.customer.address,
              newOrder.customer.district, newOrder.customer.notes, newOrder.subtotal, newOrder.discount,
              newOrder.couponCode, newOrder.deliveryFee, newOrder.total, newOrder.paymentMethod,
              newOrder.status, newOrder.createdAt
            )
          );
          for (const item of processedItems) {
            statements.push(
              env.DB.prepare(`
                INSERT INTO order_items (
                  orderId, productId, name, price, size, color, quantity, itemTotal, image
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).bind(
                newOrder.id, item.productId, item.name, item.price,
                item.size, item.color, item.quantity, item.itemTotal, item.image || ''
              )
            );
          }

          try {
            await env.DB.batch(statements);
          } catch (batchErr) {
            if (/CHECK constraint|SQLITE_CONSTRAINT/i.test(batchErr?.message || '')) {
              return jsonResponse({
                success: false,
                message: 'দুঃখিত, অর্ডারের একটি বা একাধিক পণ্যের পর্যাপ্ত স্টক নেই।'
              }, 400);
            }
            throw batchErr;
          }

          return jsonResponse({
            success: true,
            message: 'আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!',
            data: newOrder
          }, 201);
        }

        // GET /api/orders/:id
        const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
        if (orderMatch && request.method === 'GET') {
          const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
          if (authErr) return authErr;
          const orderId = decodeURIComponent(orderMatch[1]);
          const orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
          if (!orderRow) {
            return jsonResponse({ success: false, message: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' }, 404);
          }
          const { results: itemRows } = await env.DB.prepare('SELECT * FROM order_items WHERE orderId = ? ORDER BY id ASC').bind(orderId).all();
          return jsonResponse({ success: true, data: mapOrderRow(orderRow, itemRows) });
        }

        // PUT /api/orders/:id/status
        const orderStatusMatch = path.match(/^\/api\/orders\/([^/]+)\/status$/);
        if (orderStatusMatch && request.method === 'PUT') {
          const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
          if (authErr) return authErr;
          const orderId = decodeURIComponent(orderStatusMatch[1]);
          const body = await parseJsonBody(request);
          const { status } = body;

          if (!status) {
            return jsonResponse({ success: false, message: 'স্ট্যাটাস প্রদান করা আবশ্যক।' }, 400);
          }
          const allowedStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
          if (!allowedStatuses.includes(status)) {
            return jsonResponse({ success: false, message: `অবৈধ স্ট্যাটাস: ${status}। অনুমোদিত স্ট্যাটাস: ${allowedStatuses.join(', ')}` }, 400);
          }

          const orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
          if (!orderRow) {
            return jsonResponse({ success: false, message: 'অর্ডারটি খুঁজে পাওয়া যায়নি।' }, 404);
          }
          const { results: itemRows } = await env.DB.prepare('SELECT * FROM order_items WHERE orderId = ? ORDER BY id ASC').bind(orderId).all();
          const order = mapOrderRow(orderRow, itemRows);

          const statements = [];
          const oldStatus = order.status;

          if (oldStatus !== status) {
            if (oldStatus !== 'Cancelled' && status === 'Cancelled') {
              for (const item of order.items) {
                statements.push(
                  env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(item.quantity, item.productId)
                );
              }
            } else if (oldStatus === 'Cancelled' && status !== 'Cancelled') {
              const requiredStockMap = {};
              for (const item of order.items) {
                requiredStockMap[item.productId] = (requiredStockMap[item.productId] || 0) + item.quantity;
              }

              for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
                const prod = await env.DB.prepare('SELECT id, name, stock FROM products WHERE id = ?').bind(prodId).first();
                if (!prod) {
                  const itemInfo = order.items.find(i => i.productId === prodId);
                  return jsonResponse({
                    success: false,
                    message: `অর্ডার পুনর্বহাল করা সম্ভব নয়: পণ্যটি '${(itemInfo && itemInfo.name) || prodId}' ক্যাটালগ থেকে মুছে ফেলা হয়েছে।`
                  }, 400);
                }
                if (Number(prod.stock) < totalNeeded) {
                  return jsonResponse({
                    success: false,
                    message: `অর্ডার পুনর্বহাল করা সম্ভব নয়: '${prod.name}' পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stock}, প্রয়োজন: ${totalNeeded})।`
                  }, 400);
                }
              }

              for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
                statements.push(
                  env.DB.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').bind(totalNeeded, prodId)
                );
              }
            }
          }

          const updatedAt = new Date().toISOString();
          statements.push(
            env.DB.prepare('UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?').bind(status, updatedAt, orderId)
          );

          try {
            await env.DB.batch(statements);
          } catch (batchErr) {
            if (/CHECK constraint|SQLITE_CONSTRAINT/i.test(batchErr?.message || '')) {
              return jsonResponse({
                success: false,
                message: 'অর্ডার পুনর্বহাল করা সম্ভব নয়: পর্যাপ্ত স্টক নেই।'
              }, 400);
            }
            throw batchErr;
          }
          order.status = status;
          order.updatedAt = updatedAt;

          return jsonResponse({
            success: true,
            message: `অর্ডার স্ট্যাটাস সফলভাবে '${status}' করা হয়েছে।`,
            data: order
          });
        }

        // GET /api/stats
        if (path === '/api/stats' && request.method === 'GET') {
          const authErr = await requireWorkerAdminAuth(request, env, jsonResponse);
          if (authErr) return authErr;
          const prodStats = await env.DB.prepare(`
            SELECT COUNT(*) AS totalProducts, COALESCE(SUM(stock), 0) AS totalStockCount FROM products
          `).first();

          const { results: lowStockRows } = await env.DB.prepare(`
            SELECT id, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC
          `).all();

          const orderStats = await env.DB.prepare(`
            SELECT
              COUNT(*) AS totalOrders,
              COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pendingOrders,
              COALESCE(SUM(CASE WHEN status IN ('Confirmed', 'Processing') THEN 1 ELSE 0 END), 0) AS confirmedOrders,
              COALESCE(SUM(CASE WHEN status = 'Shipped' THEN 1 ELSE 0 END), 0) AS shippedOrders,
              COALESCE(SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
              COALESCE(SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelledOrders,
              COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS totalRevenue
            FROM orders
          `).first();

          const lowStockProducts = (lowStockRows || []).map(p => ({
            id: p.id,
            name: p.name,
            stock: Number(p.stock) || 0
          }));

          return jsonResponse({
            success: true,
            data: {
              totalRevenue: Number(orderStats.totalRevenue) || 0,
              totalOrders: Number(orderStats.totalOrders) || 0,
              pendingOrders: Number(orderStats.pendingOrders) || 0,
              confirmedOrders: Number(orderStats.confirmedOrders) || 0,
              shippedOrders: Number(orderStats.shippedOrders) || 0,
              deliveredOrders: Number(orderStats.deliveredOrders) || 0,
              cancelledOrders: Number(orderStats.cancelledOrders) || 0,
              totalProducts: Number(prodStats.totalProducts) || 0,
              totalStockCount: Number(prodStats.totalStockCount) || 0,
              lowStockCount: lowStockProducts.length,
              lowStockProducts
            }
          });
        }

        return jsonResponse({
          success: false,
          message: 'API রুটটি খুঁজে পাওয়া যায়নি (Route not found)'
        }, 404);
      } catch (err) {
        const status = err.status || 500;
        if (status >= 500) {
          console.error('Worker internal error:', err);
          return jsonResponse({
            success: false,
            message: 'সার্ভারে অভ্যন্তরীণ ত্রুটি ঘটেছে।'
          }, status);
        }
        return jsonResponse({
          success: false,
          message: err.message || 'অনুরোধ সম্পন্ন করা যায়নি।'
        }, status);
      }
    }

    // Serve static frontend assets
    if (env.ASSETS) {
      if (path === '/admin/' && (request.method === 'GET' || request.method === 'HEAD')) {
        const redirectUrl = new URL(request.url);
        redirectUrl.pathname = '/admin';
        return Response.redirect(redirectUrl.toString(), 307);
      }
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && request.method === 'GET') {
        if (path === '/admin') {
          return env.ASSETS.fetch(new Request(new URL('/admin.html', request.url), request));
        }
        if (!path.includes('.')) {
          return env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request));
        }
      }
      return assetRes;
    }

    return new Response('Not Found', { status: 404 });
  }
};
