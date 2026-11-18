const express = require('express');
const router = express.Router();
const dataManager = require('../dataManager');

// GET /api/products - list all products with optional filters
router.get('/', (req, res) => {
  try {
    const filters = {
      category: req.query.category,
      search: req.query.search,
      featured: req.query.featured,
      minPrice: req.query.minPrice,
      maxPrice: req.query.maxPrice,
      sort: req.query.sort
    };
    const products = dataManager.getProducts(filters);
    res.json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'পণ্য লোড করতে সমস্যা হয়েছে।',
      error: error.message
    });
  }
});

// GET /api/products/:id - single product
router.get('/:id', (req, res) => {
  try {
    const product = dataManager.getProductById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'পণ্যটি খুঁজে পাওয়া যায়নি।'
      });
    }
    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'পণ্য লোড করতে ব্যর্থ হয়েছে।',
      error: error.message
    });
  }
});

// POST /api/products - create new product
router.post('/', (req, res) => {
  try {
    const { name, price } = req.body;
    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'পণ্যের নাম দেওয়া বাধ্যতামূলক।'
      });
    }
    if (price === undefined || isNaN(parseFloat(price)) || parseFloat(price) < 0) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক মূল্য প্রদান করুন।'
      });
    }

    const newProduct = dataManager.createProduct(req.body);
    res.status(201).json({
      success: true,
      message: 'পণ্যটি সফলভাবে যুক্ত করা হয়েছে।',
      data: newProduct
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'নতুন পণ্য সংরক্ষণে সমস্যা হয়েছে।',
      error: error.message
    });
  }
});

// PUT /api/products/:id - update product
router.put('/:id', (req, res) => {
  try {
    const updated = dataManager.updateProduct(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'হালনাগাদ করার জন্য পণ্যটি পাওয়া যায়নি।'
      });
    }
    res.json({
      success: true,
      message: 'পণ্যটি সফলভাবে হালনাগাদ করা হয়েছে।',
      data: updated
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'পণ্য আপডেট করতে সমস্যা হয়েছে।',
      error: error.message
    });
  }
});

// DELETE /api/products/:id - delete product
router.delete('/:id', (req, res) => {
  try {
    const deleted = dataManager.deleteProduct(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'মুছে ফেলার জন্য পণ্যটি পাওয়া যায়নি।'
      });
    }
    res.json({
      success: true,
      message: 'পণ্যটি সফলভাবে ডিলিট করা হয়েছে।'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'পণ্য মুছতে সমস্যা হয়েছে।',
      error: error.message
    });
  }
});

module.exports = router;
