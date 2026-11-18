const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');
const statsRouter = require('./routes/stats');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Static frontend delivery
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

// API Routes
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/stats', statsRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Himel Winter Clothing API',
    uptime: process.uptime()
  });
});

// Admin redirect helper
app.get('/admin', (req, res) => {
  res.sendFile(path.join(frontendPath, 'admin.html'));
});

// Fallback for API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API রুটটি খুঁজে পাওয়া যায়নি (Route not found)'
  });
});

// Fallback for SPA/Frontend pages
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(frontendPath, 'index.html'));
  }
  next();
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    message: 'সার্ভারে অভ্যন্তরীণ ত্রুটি ঘটেছে।',
    error: process.env.NODE_ENV === 'production' ? null : err.message
  });
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`=================================================`);
    console.log(`❄️  শীতকালীন পোশাক শপ (Winter Clothing Store)`);
    console.log(`🚀 সার্ভার চালু হয়েছে: http://localhost:${PORT}`);
    console.log(`🛍️  কাস্টমার স্টোর:    http://localhost:${PORT}`);
    console.log(`⚙️  এডমিন প্যানেল:     http://localhost:${PORT}/admin.html`);
    console.log(`=================================================`);
  });
}

module.exports = app;
