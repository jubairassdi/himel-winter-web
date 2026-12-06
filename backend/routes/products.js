const express = require('express');
const router = express.Router();
const dataManager = require('../dataManager');
const { requireAdminAuth } = require('../middleware/adminAuth');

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
    console.error('GET /api/products error:', error);
    res.status(500).json({
      success: false,
      message: 'পণ্য লোড করতে সমস্যা হয়েছে।'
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
    console.error('GET /api/products/:id error:', error);
    res.status(500).json({
      success: false,
      message: 'পণ্য লোড করতে ব্যর্থ হয়েছে।'
    });
  }
});

// POST /api/products - create new product
router.post('/', requireAdminAuth, (req, res) => {
  try {
    const { name, price, salePrice, stock } = req.body;
    if (!name || String(name).trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'পণ্যের নাম দেওয়া বাধ্যতামূলক।'
      });
    }

    const numPrice = parseFloat(price);
    if (price === undefined || isNaN(numPrice) || numPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক মূল্য প্রদান করুন।'
      });
    }

    if (salePrice !== undefined && salePrice !== '' && salePrice !== null) {
      const numSalePrice = parseFloat(salePrice);
      if (isNaN(numSalePrice) || numSalePrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'সঠিক ডিসকাউন্ট মূল্য প্রদান করুন।'
        });
      }
      if (numSalePrice > numPrice) {
        return res.status(400).json({
          success: false,
          message: 'ডিসকাউন্ট মূল্য সাধারণ মূল্যের চেয়ে বেশি হতে পারে না।'
        });
      }
    }

    if (stock !== undefined && stock !== '' && stock !== null) {
      const numStock = Number(stock);
      if (isNaN(numStock) || !Number.isInteger(numStock) || numStock < 0) {
        return res.status(400).json({
          success: false,
          message: 'স্টক পরিমাণ ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।'
        });
      }
    }

    // Strict image & model safety check: NO female models, NO human heads/faces
    const safety = dataManager.validateProductImageSafety(req.body.image, req.body);
    if (!safety.valid) {
      return res.status(400).json({
        success: false,
        message: safety.error
      });
    }

    const newProduct = dataManager.createProduct(req.body);
    res.status(201).json({
      success: true,
      message: 'পণ্যটি সফলভাবে যুক্ত করা হয়েছে।',
      data: newProduct
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'নতুন পণ্য সংরক্ষণে সমস্যা হয়েছে।'
    });
  }
});

// PUT /api/products/:id - update product
router.put('/:id', requireAdminAuth, (req, res) => {
  try {
    const existing = dataManager.getProductById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'হালনাগাদ করার জন্য পণ্যটি পাওয়া যায়নি।'
      });
    }

    const { name, price, salePrice, stock } = req.body;

    if (name !== undefined && String(name).trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'পণ্যের নাম খালি রাখা যাবে না।'
      });
    }

    let effectivePrice = existing.price;
    if (price !== undefined) {
      const numPrice = parseFloat(price);
      if (isNaN(numPrice) || numPrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'সঠিক মূল্য প্রদান করুন।'
        });
      }
      effectivePrice = numPrice;
    }

    if (salePrice !== undefined && salePrice !== '' && salePrice !== null) {
      const numSalePrice = parseFloat(salePrice);
      if (isNaN(numSalePrice) || numSalePrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'সঠিক ডিসকাউন্ট মূল্য প্রদান করুন।'
        });
      }
      if (numSalePrice > effectivePrice) {
        return res.status(400).json({
          success: false,
          message: 'ডিসকাউন্ট মূল্য সাধারণ মূল্যের চেয়ে বেশি হতে পারে না।'
        });
      }
    }

    if (stock !== undefined && stock !== '' && stock !== null) {
      const numStock = Number(stock);
      if (isNaN(numStock) || !Number.isInteger(numStock) || numStock < 0) {
        return res.status(400).json({
          success: false,
          message: 'স্টক পরিমাণ ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।'
        });
      }
    }

    // Strict image & model safety check: NO female models, NO human heads/faces
    const targetImage = req.body.image !== undefined ? req.body.image : existing.image;
    const safety = dataManager.validateProductImageSafety(targetImage, {
      name: req.body.name !== undefined ? req.body.name : existing.name,
      nameEn: req.body.nameEn !== undefined ? req.body.nameEn : existing.nameEn,
      description: req.body.description !== undefined ? req.body.description : existing.description,
      category: req.body.category !== undefined ? req.body.category : existing.category,
      badge: req.body.badge !== undefined ? req.body.badge : existing.badge,
      tags: req.body.tags !== undefined ? req.body.tags : existing.tags
    });
    if (!safety.valid) {
      return res.status(400).json({
        success: false,
        message: safety.error
      });
    }

    const updated = dataManager.updateProduct(req.params.id, req.body);
    res.json({
      success: true,
      message: 'পণ্যটি সফলভাবে হালনাগাদ করা হয়েছে।',
      data: updated
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'পণ্য আপডেট করতে সমস্যা হয়েছে।'
    });
  }
});

// DELETE /api/products/:id - delete product
router.delete('/:id', requireAdminAuth, (req, res) => {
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
    console.error('DELETE /api/products/:id error:', error);
    res.status(500).json({
      success: false,
      message: 'পণ্য মুছতে সমস্যা হয়েছে।'
    });
  }
});

module.exports = router;
