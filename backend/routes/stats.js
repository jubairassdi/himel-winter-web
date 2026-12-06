const express = require('express');
const router = express.Router();
const dataManager = require('../dataManager');

// GET /api/stats - get dashboard metrics
router.get('/', (req, res) => {
  try {
    const stats = dataManager.getStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('GET /api/stats error:', error);
    res.status(500).json({
      success: false,
      message: 'পরিসংখ্যান লোড করতে ব্যর্থ হয়েছে।'
    });
  }
});

module.exports = router;
