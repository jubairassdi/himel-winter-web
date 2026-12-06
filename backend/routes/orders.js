const express = require('express');
const router = express.Router();
const dataManager = require('../dataManager');
const { requireAdminAuth } = require('../middleware/adminAuth');

const ORDER_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const ORDER_RATE_LIMIT_MAX = Number(process.env.ORDER_RATE_LIMIT_MAX) || 30;
const orderRateLimitStore = new Map();

function orderRateLimiter(req, res, next) {
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const windowStart = now - ORDER_RATE_LIMIT_WINDOW_MS;
  let timestamps = orderRateLimitStore.get(ip) || [];
  timestamps = timestamps.filter(ts => ts > windowStart);

  if (timestamps.length >= ORDER_RATE_LIMIT_MAX) {
    orderRateLimitStore.set(ip, timestamps);
    const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + ORDER_RATE_LIMIT_WINDOW_MS - now) / 1000));
    res.set('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      success: false,
      message: 'অনেক বেশি অর্ডার অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
    });
  }

  timestamps.push(now);
  orderRateLimitStore.set(ip, timestamps);
  if (orderRateLimitStore.size > 1000) {
    for (const [key, list] of orderRateLimitStore.entries()) {
      const active = list.filter(ts => ts > windowStart);
      if (active.length === 0) orderRateLimitStore.delete(key);
      else orderRateLimitStore.set(key, active);
    }
  }
  next();
}

// GET /api/orders - list all orders
router.get('/', requireAdminAuth, (req, res) => {
  try {
    const orders = dataManager.getOrders();
    res.json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error('GET /api/orders error:', error);
    res.status(500).json({
      success: false,
      message: 'অর্ডার তালিকা লোড করা যায়নি।'
    });
  }
});

// GET /api/orders/:id - get single order
router.get('/:id', requireAdminAuth, (req, res) => {
  try {
    const order = dataManager.getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'অর্ডারটি খুঁজে পাওয়া যায়নি।'
      });
    }
    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('GET /api/orders/:id error:', error);
    res.status(500).json({
      success: false,
      message: 'অর্ডারের বিবরণ লোড করা যায়নি।'
    });
  }
});

// POST /api/orders - place a new order
router.post('/', orderRateLimiter, (req, res) => {
  try {
    const newOrder = dataManager.createOrder(req.body);
    res.status(201).json({
      success: true,
      message: 'আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!',
      data: newOrder
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে।'
    });
  }
});

// PUT /api/orders/:id/status - update order status
router.put('/:id/status', requireAdminAuth, (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'স্ট্যাটাস প্রদান করা আবশ্যক।'
      });
    }

    const updated = dataManager.updateOrderStatus(req.params.id, status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'অর্ডারটি খুঁজে পাওয়া যায়নি।'
      });
    }

    res.json({
      success: true,
      message: `অর্ডার স্ট্যাটাস সফলভাবে '${status}' করা হয়েছে।`,
      data: updated
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'অর্ডার স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে।'
    });
  }
});

module.exports = router;
