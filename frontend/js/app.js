/**
 * HIMEL WINTER STORE - STOREFRONT MAIN APP
 * Manages product rendering, filtering, search, sorting, and quick-view modal.
 */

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
  loadRequestId: 0,

  get fallbackProducts() {
    if (window.fallbackProducts && Array.isArray(window.fallbackProducts) && window.fallbackProducts.length) {
      return window.fallbackProducts;
    }
    return [];
  },

  async init() {
    this.bindEvents();
    if (window.Cart) window.Cart.init();
    if (window.Checkout) window.Checkout.init();

    // Hero image resilience: single unified error handler
    const heroImg = document.getElementById('heroVisualImage');
    if (heroImg) {
      const handleHeroFallback = function() {
        if (!this.dataset.fb) {
          this.dataset.fb = '1';
          if (window.HIMALAYAN_JACKET_DATA_URL) {
            this.src = window.HIMALAYAN_JACKET_DATA_URL;
            return;
          }
        }
        this.onerror = null;
        this.src = 'assets/images/placeholder.svg';
      };
      heroImg.onerror = handleHeroFallback;
      if (heroImg.complete && heroImg.naturalWidth === 0) {
        handleHeroFallback.call(heroImg);
      }
    }

    await this.loadProducts();
  },

  async loadProducts() {
    const requestId = ++this.loadRequestId;
    const grid = document.getElementById('productsGrid');
    const countEl = document.getElementById('productsCount');

    if (grid) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
          <p style="font-weight: 600; color: #64748b;">শীতের পোশাক সম্ভার লোড হচ্ছে...</p>
        </div>
      `;
    }

    const getEffPrice = (p) => (window.getEffectivePrice ? window.getEffectivePrice(p) : (p.salePrice ?? p.price));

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
      if (requestId !== this.loadRequestId) return;

      let list = res.data || [];

      // Sync cart items with latest price & stock
      if (window.Cart && typeof window.Cart.syncWithProducts === 'function') {
        window.Cart.syncWithProducts(list);
      }

      // Apply client-side price filter
      if (this.priceFilter === 'under1000') {
        list = list.filter(p => getEffPrice(p) < 1000);
      } else if (this.priceFilter === '1000to2500') {
        list = list.filter(p => {
          const ep = getEffPrice(p);
          return ep >= 1000 && ep <= 2500;
        });
      } else if (this.priceFilter === 'over2500') {
        list = list.filter(p => getEffPrice(p) > 2500);
      }

      this.products = list;
      this.renderProducts(list);

      if (countEl) {
        countEl.innerHTML = `<strong>${list.length}</strong> টি পণ্য প্রদর্শিত হচ্ছে`;
      }
    } catch (err) {
      if (requestId !== this.loadRequestId) return;

      // Offline / Static Pages mode fallback
      if (this.fallbackProducts && this.fallbackProducts.length > 0) {
        let list = [...this.fallbackProducts];

        if (window.Cart && typeof window.Cart.syncWithProducts === 'function') {
          window.Cart.syncWithProducts(list);
        }

        if (this.activeCategory && this.activeCategory !== 'all') {
          list = list.filter(p => p.category === this.activeCategory);
        }
        if (this.searchQuery) {
          const s = this.searchQuery.toLowerCase();
          list = list.filter(p =>
            (p.id && p.id.toLowerCase().includes(s)) ||
            (p.name && p.name.toLowerCase().includes(s)) ||
            (p.nameEn && p.nameEn.toLowerCase().includes(s)) ||
            (p.description && p.description.toLowerCase().includes(s)) ||
            (p.category && p.category.toLowerCase().includes(s)) ||
            (p.badge && p.badge.toLowerCase().includes(s))
          );
        }
        if (this.priceFilter === 'under1000') {
          list = list.filter(p => getEffPrice(p) < 1000);
        } else if (this.priceFilter === '1000to2500') {
          list = list.filter(p => {
            const ep = getEffPrice(p);
            return ep >= 1000 && ep <= 2500;
          });
        } else if (this.priceFilter === 'over2500') {
          list = list.filter(p => getEffPrice(p) > 2500);
        }

        if (this.sortOrder === 'featured') {
          list.sort((a, b) => {
            if (b.isFeatured !== a.isFeatured) return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
            return (b.rating || 0) - (a.rating || 0);
          });
        } else if (this.sortOrder === 'price-asc') {
          list.sort((a, b) => getEffPrice(a) - getEffPrice(b));
        } else if (this.sortOrder === 'price-desc') {
          list.sort((a, b) => getEffPrice(b) - getEffPrice(a));
        } else if (this.sortOrder === 'rating') {
          list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        } else if (this.sortOrder === 'newest') {
          list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        }

        this.products = list;
        this.renderProducts(list);
        if (countEl) {
          countEl.innerHTML = `<strong>${list.length}</strong> টি পণ্য প্রদর্শিত হচ্ছে <span style="font-size:0.8rem; color:#f59e0b;">(অফলাইন প্রিভিউ)</span>`;
        }
        return;
      }
      if (grid) {
        const cleanErr = window.escapeHtml ? window.escapeHtml(err.message) : err.message;
        grid.innerHTML = `
          <div class="empty-catalog">
            <h3 class="empty-title">পণ্য লোড করতে সমস্যা হয়েছে</h3>
            <p class="empty-desc">${cleanErr}</p>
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
          <h3 class="empty-title">কোনো পণ্য পাওয়া যায়নি</h3>
          <p class="empty-desc">অন্য কোনো ক্যাটাগরি অথবা সার্চ কি-ওয়ার্ড দিয়ে আবার চেষ্টা করুন।</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list.map(product => {
      const effPrice = window.getEffectivePrice ? window.getEffectivePrice(product) : (product.salePrice || product.price);
      const hasDiscount = typeof product.salePrice === 'number' && product.salePrice >= 0 && product.salePrice < product.price;
      const discountPercent = (hasDiscount && product.price > 0) ? Math.round(((product.price - effPrice) / product.price) * 100) : 0;
      const cleanBadge = window.escapeHtml(product.badge || '');
      const badgeClass = cleanBadge ? `badge-${cleanBadge.toLowerCase().replace(/\s+/g, '-')}` : '';
      const cleanName = window.escapeHtml(product.name);
      const cleanId = window.escapeHtml(product.id);
      const resolvedImg = window.resolveImagePath ? window.resolveImagePath(product.image) : (product.image || 'assets/images/placeholder.svg');

      const isOutOfStock = product.stock <= 0;
      const isLowStock = product.stock > 0 && product.stock <= 5;
      const stockText = isOutOfStock
        ? '<span class="stock-indicator stock-out">স্টক শেষ (Out of Stock)</span>'
        : isLowStock
        ? `<span class="stock-indicator stock-low">আর মাত্র ${product.stock} টি বাকি আছে!</span>`
        : `<span class="stock-indicator stock-in">ইন স্টক (${product.stock} টি)</span>`;

      const ratingVal = (typeof product.rating === 'number' && !isNaN(product.rating)) ? product.rating : 4.8;
      const reviewsVal = (typeof product.reviewsCount === 'number' && !isNaN(product.reviewsCount)) ? product.reviewsCount : 0;
      const cleanCategoryLabel = window.escapeHtml ? window.escapeHtml(this.getCategoryLabel(product.category)) : this.getCategoryLabel(product.category);

      return `
        <div class="product-card" data-id="${cleanId}">
          <div class="card-image-box" onclick="App.openQuickView(this.closest('.product-card').dataset.id)" style="cursor: pointer;" title="বিস্তারিত দেখতে ক্লিক করুন">
            ${cleanBadge ? `<span class="badge-tag ${badgeClass}">${cleanBadge}</span>` : ''}
            ${hasDiscount ? `<span class="discount-tag">-${discountPercent}%</span>` : ''}
            <img src="${window.escapeHtml(resolvedImg)}" alt="${cleanName}" loading="lazy" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';if(this.src.indexOf('himalayan-jacket')!==-1||'${cleanId}'==='prod-1'){this.src='assets/images/himalayan-jacket.jpg';}else if(/^prod-\d+$/.test('${cleanId}')){this.src='assets/images/products/${cleanId}.jpg';}else{this.src='assets/images/placeholder.svg';}}else if(this.dataset.fallback==='1'){this.dataset.fallback='2';if((this.src.indexOf('himalayan-jacket')!==-1||'${cleanId}'==='prod-1')&&window.HIMALAYAN_JACKET_DATA_URL){this.src=window.HIMALAYAN_JACKET_DATA_URL;}else{this.src='assets/images/placeholder.svg';}}else{this.onerror=null;this.src='assets/images/placeholder.svg';}">
            <div class="quick-view-overlay">
              <button type="button" class="btn-quick-view" onclick="event.stopPropagation(); App.openQuickView(this.closest('.product-card').dataset.id)">দ্রুত দেখুন (Quick View)</button>
            </div>
          </div>

          <div class="card-content">
            <span class="card-category">${cleanCategoryLabel}</span>
            <h3 class="card-title" title="${cleanName}" onclick="App.openQuickView(this.closest('.product-card').dataset.id)" style="cursor: pointer;">${cleanName}</h3>
            
            <div class="card-rating">
              <span class="star-icons">★</span>
              <strong>${ratingVal}</strong>
              <span>(${reviewsVal} রিভিউ)</span>
            </div>

            <div class="card-price-row">
              <span class="current-price">৳${effPrice.toLocaleString('bn-BD')}</span>
              ${hasDiscount ? `<span class="old-price">৳${product.price.toLocaleString('bn-BD')}</span>` : ''}
            </div>

            ${stockText}

            <button type="button" class="btn-add-cart" onclick="App.quickAddToCart(this.closest('.product-card').dataset.id)" ${isOutOfStock ? 'disabled' : ''}>
              ${isOutOfStock ? 'স্টক শেষ' : 'ব্যাগে যোগ করুন'}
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
    const product = this.products.find(p => p.id === productId) || (this.fallbackProducts && this.fallbackProducts.find(p => p.id === productId));
    if (!product) return;

    this.currentQuickViewProduct = product;
    this.selectedQvSize = (product.sizes && product.sizes[0]) || 'Free Size';
    this.selectedQvColor = (product.colors && product.colors[0]) || 'Standard';

    const isOutOfStock = product.stock <= 0;
    this.selectedQvQty = isOutOfStock ? 0 : 1;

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

    if (imgEl) {
      delete imgEl.dataset.fallback;
      imgEl.onerror = function() {
        if (!this.dataset.fallback) {
          this.dataset.fallback = '1';
          if (product.id === 'prod-1' || this.src.indexOf('himalayan-jacket') !== -1) {
            if (window.HIMALAYAN_JACKET_DATA_URL) {
              this.src = window.HIMALAYAN_JACKET_DATA_URL;
            } else {
              this.src = 'assets/images/himalayan-jacket.jpg';
            }
          } else if (product.id && /^prod-\d+$/.test(product.id)) {
            this.src = `assets/images/products/${product.id}.jpg`;
          } else {
            this.src = 'assets/images/placeholder.svg';
          }
        } else if (this.dataset.fallback === '1') {
          this.dataset.fallback = '2';
          this.src = 'assets/images/placeholder.svg';
        } else {
          this.onerror = null;
          this.src = 'assets/images/placeholder.svg';
        }
      };
      const resolvedSrc = window.resolveImagePath ? window.resolveImagePath(product.image) : (product.image || 'assets/images/placeholder.svg');
      imgEl.src = resolvedSrc;
    }
    if (catEl) catEl.textContent = this.getCategoryLabel(product.category);
    if (titleEl) titleEl.textContent = product.name;

    const effPrice = window.getEffectivePrice ? window.getEffectivePrice(product) : (product.salePrice || product.price);
    const hasDiscount = typeof product.salePrice === 'number' && product.salePrice >= 0 && product.salePrice < product.price;

    if (salePriceEl) salePriceEl.textContent = `৳${effPrice.toLocaleString('bn-BD')}`;
    
    if (oldPriceEl) {
      if (hasDiscount) {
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
        : 'স্টক শেষ (Out of Stock)';
      stockEl.style.color = product.stock > 0 ? '#10b981' : '#ef4444';
    }

    if (qtyValueEl) qtyValueEl.textContent = isOutOfStock ? '0' : '1';

    const btnAdd = document.getElementById('btnQvAddToCart');
    const btnBuy = document.getElementById('btnQvBuyNow');
    const qvDec = document.getElementById('qvQtyDec');
    const qvInc = document.getElementById('qvQtyInc');

    if (btnAdd) {
      btnAdd.disabled = isOutOfStock;
      const span = btnAdd.querySelector('span');
      if (span) span.textContent = isOutOfStock ? 'স্টক শেষ' : 'ব্যাগে যোগ করুন';
    }
    if (btnBuy) {
      btnBuy.disabled = isOutOfStock;
      const span = btnBuy.querySelector('span');
      if (span) span.textContent = isOutOfStock ? 'স্টক শেষ' : 'এখনই অর্ডার করুন';
    }
    if (qvDec) qvDec.disabled = isOutOfStock;
    if (qvInc) qvInc.disabled = isOutOfStock;

    // Render sizes
    if (sizeContainer) {
      sizeContainer.innerHTML = (product.sizes || ['Free Size']).map((s, idx) => {
        const cleanS = window.escapeHtml(s);
        return `<button type="button" class="pill-option ${idx === 0 ? 'active' : ''}" data-size="${cleanS}" onclick="App.selectQvSize(this.dataset.size, this)">${cleanS}</button>`;
      }).join('');
    }

    // Render colors
    if (colorContainer) {
      colorContainer.innerHTML = (product.colors || ['Standard']).map((c, idx) => {
        const cleanC = window.escapeHtml(c);
        return `<button type="button" class="pill-option ${idx === 0 ? 'active' : ''}" data-color="${cleanC}" onclick="App.selectQvColor(this.dataset.color, this)">${cleanC}</button>`;
      }).join('');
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
    if (!this.currentQuickViewProduct || this.currentQuickViewProduct.stock <= 0) return;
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

  showOffers() {
    const catalogEl = document.getElementById('catalog');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth' });
    }
    if (window.showToast) {
      window.showToast('সক্রিয় কুপন কোড: WINTER20 (২০% ছাড়), WINTER10 (১০% ছাড়), FLAT100 (৳১০০ ছাড়)!', 'info');
    }
  },

  showPolicy(type) {
    const messages = {
      delivery: 'ডেলিভারি চার্জ ও সময়: ঢাকা সিটিতে ৳৬০ (১-২ দিন), ঢাকার বাইরে সারা দেশে ৳১২০ (২-৪ দিন)।',
      exchange: 'পণ্য পরিবর্তন নীতি: ডেলিভারি পাওয়ার ৭ দিনের মধ্যে সাইজ বা পণ্যের ত্রুটি থাকলে সহজ এক্সচেঞ্জ সুবিধা।',
      cod: 'ক্যাশ অন ডেলিভারি: কোনো অগ্রিম পেমেন্ট ছাড়াই পণ্য হাতে পেয়ে চেক করে মূল্য পরিশোধের সুবিধা।'
    };
    if (window.showToast) {
      window.showToast(messages[type] || messages.delivery, 'info');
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

    // Keyboard ESC listener
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const qvModal = document.getElementById('quickViewModal');
        if (qvModal && qvModal.classList.contains('active')) {
          this.closeQuickView();
        }
      }
    });
  }
};

window.App = App;

// Auto initialize safely on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}
