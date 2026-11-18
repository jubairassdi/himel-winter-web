const express = require('express');
const router = express.Router();
const dataManager = require('../dataManager');

// GET /api/orders - list all orders
router.get('/', (req, res) => {
  try {
    const orders = dataManager.getOrders();
    res.json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'অর্ডার তালিকা লোড করা যায়নি।',
      error: error.message
    });
  }
});

// GET /api/orders/:id - get single order
router.get('/:id', (req, res) => {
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
    res.status(500).json({
      success: false,
      message: 'অর্ডারের বিবরণ লোড করা যায়নি।',
      error: error.message
    });
  }
});

// POST /api/orders - place a new order
router.post('/', (req, res) => {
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
router.put('/:id/status', (req, res) => {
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
