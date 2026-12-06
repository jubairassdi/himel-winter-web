const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');
const statsRouter = require('./routes/stats');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5000;

function isAllowedOrigin(origin, reqOrigin) {
  if (!origin) return true;
  if (reqOrigin && origin === reqOrigin) return true;
  if (origin === 'https://winter-collection.jubair-assdi.workers.dev') return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

// Middleware
app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  const host = req.headers.host;
  const reqOrigin = host ? `${req.protocol}://${host}` : '';
  if (!origin) {
    return callback(null, { origin: false });
  }
  if (isAllowedOrigin(origin, reqOrigin)) {
    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    });
  }
  const err = new Error('অননুমোদিত অরিজিন (CORS origin not allowed)।');
  err.status = 403;
  return callback(err);
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Static frontend delivery
const frontendPath = path.join(__dirname, '..', 'frontend');
const rootPath = path.join(__dirname, '..');
app.use(express.static(frontendPath));
app.use('/frontend', express.static(frontendPath));
app.use('/assets', express.static(path.join(frontendPath, 'assets')));
app.use('/assets', express.static(path.join(rootPath, 'assets')));
app.use('/images', express.static(path.join(frontendPath, 'assets', 'images')));

// API Routes
app.use('/api/admin', adminRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/stats', statsRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Himel Winter Clothing API',
    database: 'sqlite',
    uptime: process.uptime()
  });
});

// Admin redirect helper
app.get('/admin', (req, res) => {
  if (req.path === '/admin/') {
    const qIndex = req.originalUrl.indexOf('?');
    const qs = qIndex >= 0 ? req.originalUrl.slice(qIndex) : '';
    return res.redirect(302, `/admin${qs}`);
  }
  res.sendFile(path.join(frontendPath, 'admin.html'));
});

// Fallback for API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API রুটটি খুঁজে পাওয়া যায়নি (Route not found)'
  });
});

// Fallback for SPA/Frontend pages (only for HTML page navigations; returns 404 for missing static assets)
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    const ext = path.extname(req.path).toLowerCase();
    if (ext && ext !== '.html' && ext !== '.htm') {
      return res.status(404).json({
        success: false,
        message: 'স্ট্যাটিক ফাইলটি খুঁজে পাওয়া যায়নি (Static asset not found)'
      });
    }
    return res.sendFile(path.join(frontendPath, 'index.html'));
  }
  next();
});

// Global error handler
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('Unhandled server error:', err);
  }
  const message = status === 400
    ? 'অনুরোধের ডেটা ফরম্যাট সঠিক নয় (Invalid JSON payload)।'
    : status === 403
      ? (err.message || 'অননুমোদিত অরিজিন (CORS origin not allowed)।')
      : 'সার্ভারে অভ্যন্তরীণ ত্রুটি ঘটেছে।';
  res.status(status).json({
    success: false,
    message
  });
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`=================================================`);
    console.log(`শীতকালীন পোশাক শপ (Winter Clothing Store)`);
    console.log(`সার্ভার চালু হয়েছে: http://localhost:${PORT}`);
    console.log(`কাস্টমার স্টোর:    http://localhost:${PORT}`);
    console.log(`এডমিন প্যানেল:     http://localhost:${PORT}/admin.html`);
    console.log(`=================================================`);
  });
}

module.exports = app;
