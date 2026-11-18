/**
 * HIMEL WINTER STORE - STOREFRONT MAIN APP
 * Manages product rendering, filtering, search, sorting, and quick-view modal.
 */

// Toast notification helper
window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    }, 300);
  }, 3500);
};

const App = {
  products: [],
  activeCategory: 'all',
  searchQuery: '',
  sortOrder: 'featured',
  priceFilter: 'all',
  currentQuickViewProduct: null,
  selectedQvSize: null,
  selectedQvColor: null,
  selectedQvQty: 1,

  async init() {
    this.bindEvents();
    await this.loadProducts();
    if (window.Cart) window.Cart.init();
    if (window.Checkout) window.Checkout.init();
  },

  async loadProducts() {
    const grid = document.getElementById('productsGrid');
    const countEl = document.getElementById('productsCount');

    if (grid) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
          <div style="font-size: 2rem; margin-bottom: 10px;">❄️</div>
          <p style="font-weight: 600; color: #64748b;">শীতের পোশাক সম্ভার লোড হচ্ছে...</p>
        </div>
      `;
    }

    try {
      const params = {};
      if (this.activeCategory && this.activeCategory !== 'all') {
        params.category = this.activeCategory;
      }
      if (this.searchQuery) {
        params.search = this.searchQuery;
      }
      if (this.sortOrder) {
        params.sort = this.sortOrder;
      }

      const res = await Api.getProducts(params);
      let list = res.data || [];

      // Apply client-side price filter
      if (this.priceFilter === 'under1000') {
        list = list.filter(p => (p.salePrice || p.price) < 1000);
      } else if (this.priceFilter === '1000to2500') {
        list = list.filter(p => (p.salePrice || p.price) >= 1000 && (p.salePrice || p.price) <= 2500);
      } else if (this.priceFilter === 'over2500') {
        list = list.filter(p => (p.salePrice || p.price) > 2500);
      }

      this.products = list;
      this.renderProducts(list);

      if (countEl) {
        countEl.innerHTML = `<strong>${list.length}</strong> টি পণ্য প্রদর্শিত হচ্ছে`;
      }
    } catch (err) {
      if (grid) {
        grid.innerHTML = `
          <div class="empty-catalog">
            <div class="empty-icon">⚠️</div>
            <h3 class="empty-title">পণ্য লোড করতে সমস্যা হয়েছে</h3>
            <p class="empty-desc">${err.message}</p>
          </div>
        `;
      }
    }
  },

  renderProducts(list) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    if (!list || list.length === 0) {
      grid.innerHTML = `
        <div class="empty-catalog">
          <div class="empty-icon">🧥</div>
          <h3 class="empty-title">কোনো পণ্য পাওয়া যায়নি</h3>
          <p class="empty-desc">অন্য কোনো ক্যাটাগরি অথবা সার্চ কি-ওয়ার্ড দিয়ে আবার চেষ্টা করুন।</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list.map(product => {
      const hasDiscount = product.salePrice && product.salePrice < product.price;
      const discountPercent = hasDiscount ? Math.round(((product.price - product.salePrice) / product.price) * 100) : 0;
      const badgeClass = product.badge ? `badge-${product.badge.toLowerCase().replace(/\s+/g, '-')}` : '';

      const isOutOfStock = product.stock <= 0;
      const isLowStock = product.stock > 0 && product.stock <= 5;
      const stockText = isOutOfStock
        ? '<span class="stock-indicator stock-out">✕ স্টক শেষ (Out of Stock)</span>'
        : isLowStock
        ? `<span class="stock-indicator stock-low">⚠️ আর মাত্র ${product.stock} টি বাকি আছে!</span>`
        : `<span class="stock-indicator stock-in">✓ ইন স্টক (${product.stock} টি)</span>`;

      return `
        <div class="product-card" data-id="${product.id}">
          <div class="card-image-box">
            ${product.badge ? `<span class="badge-tag ${badgeClass}">${product.badge}</span>` : ''}
            ${hasDiscount ? `<span class="discount-tag">-${discountPercent}%</span>` : ''}
            <img src="${product.image}" alt="${product.name}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=600&q=80'">
            <div class="quick-view-overlay">
              <button class="btn-quick-view" onclick="App.openQuickView('${product.id}')">🔍 দ্রুত দেখুন (Quick View)</button>
            </div>
          </div>

          <div class="card-content">
            <span class="card-category">${this.getCategoryLabel(product.category)}</span>
            <h3 class="card-title" title="${product.name}">${product.name}</h3>
            
            <div class="card-rating">
              <span class="star-icons">★</span>
              <strong>${product.rating || '4.8'}</strong>
              <span>(${product.reviewsCount || 12} রিভিউ)</span>
            </div>

            <div class="card-price-row">
              <span class="current-price">৳${(product.salePrice || product.price).toLocaleString('bn-BD')}</span>
              ${hasDiscount ? `<span class="old-price">৳${product.price.toLocaleString('bn-BD')}</span>` : ''}
            </div>

            ${stockText}

            <button class="btn-add-cart" onclick="App.quickAddToCart('${product.id}')" ${isOutOfStock ? 'disabled' : ''}>
              ${isOutOfStock ? 'স্টক শেষ' : '🛒 ব্যাগে যোগ করুন'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  getCategoryLabel(category) {
    const labels = {
      jackets: 'জ্যাকেট ও কোট',
      hoodies: 'হুডি ও সোয়েটশার্ট',
      sweaters: 'সোয়েটার ও কার্ডিগান',
      shawls: 'শাল ও মাফলার',
      thermal: 'থার্মাল ও এক্সেসরিজ'
    };
    return labels[category] || category;
  },

  quickAddToCart(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    if (product.stock <= 0) {
      window.showToast('দুঃখিত, এই পণ্যটির স্টক শেষ হয়ে গেছে।', 'error');
      return;
    }

    try {
      const defaultSize = (product.sizes && product.sizes[0]) || 'Free Size';
      const defaultColor = (product.colors && product.colors[0]) || 'Standard';
      Cart.addItem(product, 1, defaultSize, defaultColor);
      window.showToast(`'${product.name}' ব্যাগে যোগ করা হয়েছে!`, 'success');
    } catch (e) {
      window.showToast(e.message, 'error');
    }
  },

  openQuickView(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    this.currentQuickViewProduct = product;
    this.selectedQvSize = (product.sizes && product.sizes[0]) || 'Free Size';
    this.selectedQvColor = (product.colors && product.colors[0]) || 'Standard';
    this.selectedQvQty = 1;

    const modal = document.getElementById('quickViewModal');
    const backdrop = document.getElementById('quickViewBackdrop');

    const imgEl = document.getElementById('qvImage');
    const catEl = document.getElementById('qvCategory');
    const titleEl = document.getElementById('qvTitle');
    const salePriceEl = document.getElementById('qvSalePrice');
    const oldPriceEl = document.getElementById('qvOldPrice');
    const descEl = document.getElementById('qvDesc');
    const stockEl = document.getElementById('qvStockStatus');
    const sizeContainer = document.getElementById('qvSizesList');
    const colorContainer = document.getElementById('qvColorsList');
    const qtyValueEl = document.getElementById('qvQtyValue');

    if (imgEl) imgEl.src = product.image;
    if (catEl) catEl.textContent = this.getCategoryLabel(product.category);
    if (titleEl) titleEl.textContent = product.name;
    if (salePriceEl) salePriceEl.textContent = `৳${(product.salePrice || product.price).toLocaleString('bn-BD')}`;
    
    if (oldPriceEl) {
      if (product.salePrice && product.salePrice < product.price) {
        oldPriceEl.textContent = `৳${product.price.toLocaleString('bn-BD')}`;
        oldPriceEl.style.display = 'inline';
      } else {
        oldPriceEl.style.display = 'none';
      }
    }

    if (descEl) descEl.textContent = product.description;

    if (stockEl) {
      stockEl.textContent = product.stock > 0 
        ? `উপলব্ধ স্টক: ${product.stock} টি` 
        : 'স্টক শেষ';
      stockEl.style.color = product.stock > 0 ? '#10b981' : '#ef4444';
    }

    if (qtyValueEl) qtyValueEl.textContent = '1';

    // Render sizes
    if (sizeContainer) {
      sizeContainer.innerHTML = (product.sizes || ['Free Size']).map((s, idx) => `
        <button class="pill-option ${idx === 0 ? 'active' : ''}" onclick="App.selectQvSize('${s}', this)">${s}</button>
      `).join('');
    }

    // Render colors
    if (colorContainer) {
      colorContainer.innerHTML = (product.colors || ['Standard']).map((c, idx) => `
        <button class="pill-option ${idx === 0 ? 'active' : ''}" onclick="App.selectQvColor('${c}', this)">${c}</button>
      `).join('');
    }

    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  selectQvSize(size, btn) {
    this.selectedQvSize = size;
    const container = document.getElementById('qvSizesList');
    if (container) {
      container.querySelectorAll('.pill-option').forEach(el => el.classList.remove('active'));
    }
    btn.classList.add('active');
  },

  selectQvColor(color, btn) {
    this.selectedQvColor = color;
    const container = document.getElementById('qvColorsList');
    if (container) {
      container.querySelectorAll('.pill-option').forEach(el => el.classList.remove('active'));
    }
    btn.classList.add('active');
  },

  updateQvQty(change) {
    if (!this.currentQuickViewProduct) return;
    const max = this.currentQuickViewProduct.stock;
    let next = this.selectedQvQty + change;
    if (next < 1) next = 1;
    if (next > max) {
      window.showToast(`সর্বোচ্চ উপলব্ধ স্টক ${max} টি`, 'error');
      return;
    }
    this.selectedQvQty = next;
    const el = document.getElementById('qvQtyValue');
    if (el) el.textContent = next;
  },

  closeQuickView() {
    const modal = document.getElementById('quickViewModal');
    const backdrop = document.getElementById('quickViewBackdrop');
    if (modal) modal.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  },

  addQvToCart(buyNow = false) {
    if (!this.currentQuickViewProduct) return;
    if (this.currentQuickViewProduct.stock <= 0) {
      window.showToast('এই পণ্যটির স্টক শেষ হয়ে গেছে।', 'error');
      return;
    }

    try {
      Cart.addItem(
        this.currentQuickViewProduct,
        this.selectedQvQty,
        this.selectedQvSize,
        this.selectedQvColor
      );
      this.closeQuickView();

      if (buyNow) {
        Cart.closeDrawer();
        Checkout.openModal();
      } else {
        window.showToast(`'${this.currentQuickViewProduct.name}' ব্যাগে যোগ করা হয়েছে!`, 'success');
      }
    } catch (err) {
      window.showToast(err.message, 'error');
    }
  },

  bindEvents() {
    // Category pill buttons
    const categoryBtns = document.querySelectorAll('.btn-category');
    categoryBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        categoryBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeCategory = btn.dataset.category || 'all';
        this.loadProducts();
      });
    });

    // Search input with debounce
    const searchInput = document.getElementById('siteSearchInput');
    if (searchInput) {
      let timeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          this.searchQuery = e.target.value.trim();
          this.loadProducts();
        }, 300);
      });
    }

    // Sort select
    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.sortOrder = e.target.value;
        this.loadProducts();
      });
    }

    // Price range select
    const priceSelect = document.getElementById('priceFilterSelect');
    if (priceSelect) {
      priceSelect.addEventListener('change', (e) => {
        this.priceFilter = e.target.value;
        this.loadProducts();
      });
    }

    // Quick View Modal Close
    const closeQvBtn = document.getElementById('closeQvBtn');
    if (closeQvBtn) {
      closeQvBtn.addEventListener('click', () => this.closeQuickView());
    }

    const qvBackdrop = document.getElementById('quickViewBackdrop');
    if (qvBackdrop) {
      qvBackdrop.addEventListener('click', () => this.closeQuickView());
    }

    // Quick view quantity controls
    const qvDec = document.getElementById('qvQtyDec');
    if (qvDec) qvDec.addEventListener('click', () => this.updateQvQty(-1));

    const qvInc = document.getElementById('qvQtyInc');
    if (qvInc) qvInc.addEventListener('click', () => this.updateQvQty(1));

    // Quick view Action Buttons
    const btnQvAdd = document.getElementById('btnQvAddToCart');
    if (btnQvAdd) btnQvAdd.addEventListener('click', () => this.addQvToCart(false));

    const btnQvBuyNow = document.getElementById('btnQvBuyNow');
    if (btnQvBuyNow) btnQvBuyNow.addEventListener('click', () => this.addQvToCart(true));
  }
};

window.App = App;

// Auto initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
