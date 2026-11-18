/**
 * HIMEL WINTER STORE - CART MODULE
 * Handles shopping cart, promo codes, delivery selection, and drawer UI.
 */

const Cart = {
  STORAGE_KEY: 'himel_winter_cart_items',
  COUPON_KEY: 'himel_winter_coupon',
  DELIVERY_KEY: 'himel_winter_delivery_area',

  items: [],
  coupon: '',
  deliveryArea: 'dhaka', // 'dhaka' (60 BDT) or 'outside' (120 BDT)

  init() {
    this.loadState();
    this.bindEvents();
    this.render();
  },

  loadState() {
    try {
      const storedItems = localStorage.getItem(this.STORAGE_KEY);
      this.items = storedItems ? JSON.parse(storedItems) : [];
      this.coupon = localStorage.getItem(this.COUPON_KEY) || '';
      this.deliveryArea = localStorage.getItem(this.DELIVERY_KEY) || 'dhaka';
    } catch (e) {
      this.items = [];
      this.coupon = '';
      this.deliveryArea = 'dhaka';
    }
  },

  saveState() {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.items));
    localStorage.setItem(this.COUPON_KEY, this.coupon);
    localStorage.setItem(this.DELIVERY_KEY, this.deliveryArea);
    this.notifyChange();
  },

  notifyChange() {
    window.dispatchEvent(new CustomEvent('cartChanged', { detail: this.getSummary() }));
  },

  addItem(product, quantity = 1, size = null, color = null) {
    const chosenSize = size || (product.sizes && product.sizes[0]) || 'Free Size';
    const chosenColor = color || (product.colors && product.colors[0]) || 'Standard';
    const itemKey = `${product.id}-${chosenSize}-${chosenColor}`;

    const existingIndex = this.items.findIndex(i => i.key === itemKey);
    const price = product.salePrice || product.price;

    if (existingIndex > -1) {
      const currentQty = this.items[existingIndex].quantity;
      const newQty = currentQty + quantity;
      if (newQty > product.stock) {
        throw new Error(`সর্বোচ্চ স্টক উপলব্ধ: ${product.stock} টি`);
      }
      this.items[existingIndex].quantity = newQty;
    } else {
      if (quantity > product.stock) {
        throw new Error(`সর্বোচ্চ স্টক উপলব্ধ: ${product.stock} টি`);
      }
      this.items.push({
        key: itemKey,
        productId: product.id,
        name: product.name,
        nameEn: product.nameEn,
        price: price,
        originalPrice: product.price,
        image: product.image,
        size: chosenSize,
        color: chosenColor,
        quantity: quantity,
        stock: product.stock
      });
    }

    this.saveState();
    this.render();
    this.openDrawer();
  },

  updateQuantity(itemKey, newQuantity) {
    const item = this.items.find(i => i.key === itemKey);
    if (!item) return;

    const qty = parseInt(newQuantity, 10);
    if (qty <= 0) {
      this.removeItem(itemKey);
      return;
    }

    if (item.stock && qty > item.stock) {
      if (window.showToast) window.showToast(`সর্বোচ্চ উপলব্ধ স্টক ${item.stock} টি`, 'error');
      return;
    }

    item.quantity = qty;
    this.saveState();
    this.render();
  },

  removeItem(itemKey) {
    this.items = this.items.filter(i => i.key !== itemKey);
    this.saveState();
    this.render();
    if (window.showToast) window.showToast('পণ্যটি ব্যাগ থেকে সরানো হয়েছে।', 'info');
  },

  clearCart() {
    this.items = [];
    this.coupon = '';
    this.saveState();
    this.render();
  },

  applyCoupon(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('দয়া করে সঠিক কুপন কোড লিখুন।');
    }

    if (cleanCode === 'WINTER20' || cleanCode === 'WINTER10' || cleanCode === 'SHEET10' || cleanCode === 'FLAT100') {
      this.coupon = cleanCode;
      this.saveState();
      this.render();
      return cleanCode;
    } else {
      throw new Error('অবৈধ বা মেয়াদোত্তীর্ণ কুপন কোড! চেষ্টা করুন: WINTER20');
    }
  },

  removeCoupon() {
    this.coupon = '';
    this.saveState();
    this.render();
  },

  setDeliveryArea(area) {
    this.deliveryArea = area === 'outside' ? 'outside' : 'dhaka';
    this.saveState();
    this.render();
  },

  getSummary() {
    let subtotal = 0;
    let totalItems = 0;

    for (const item of this.items) {
      subtotal += item.price * item.quantity;
      totalItems += item.quantity;
    }

    let discount = 0;
    if (this.coupon === 'WINTER20') {
      discount = Math.round(subtotal * 0.20);
    } else if (this.coupon === 'WINTER10' || this.coupon === 'SHEET10') {
      discount = Math.round(subtotal * 0.10);
    } else if (this.coupon === 'FLAT100') {
      discount = Math.min(100, subtotal);
    }

    const deliveryFee = this.items.length === 0 ? 0 : (this.deliveryArea === 'outside' ? 120 : 60);
    const total = Math.max(0, subtotal - discount + deliveryFee);

    return {
      items: this.items,
      totalItems,
      subtotal,
      discount,
      coupon: this.coupon,
      deliveryArea: this.deliveryArea,
      deliveryFee,
      total
    };
  },

  openDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const backdrop = document.getElementById('cartBackdrop');
    if (drawer) drawer.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  closeDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const backdrop = document.getElementById('cartBackdrop');
    if (drawer) drawer.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  },

  bindEvents() {
    // Drawer triggers
    const openBtn = document.getElementById('openCartBtn');
    if (openBtn) {
      openBtn.addEventListener('click', () => this.openDrawer());
    }

    const closeBtn = document.getElementById('closeCartBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeDrawer());
    }

    const backdrop = document.getElementById('cartBackdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => this.closeDrawer());
    }

    // Coupon form submission
    const couponForm = document.getElementById('cartCouponForm');
    if (couponForm) {
      couponForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('cartCouponInput');
        if (!input) return;
        try {
          this.applyCoupon(input.value);
          input.value = '';
          if (window.showToast) window.showToast('🎉 কুপন কোড সফলভাবে যোগ করা হয়েছে!', 'success');
        } catch (err) {
          if (window.showToast) window.showToast(err.message, 'error');
        }
      });
    }

    // Delivery Radio Change
    document.addEventListener('change', (e) => {
      if (e.target.name === 'deliveryLocation') {
        this.setDeliveryArea(e.target.value);
      }
    });

    // Checkout button inside drawer
    const proceedCheckoutBtn = document.getElementById('btnProceedCheckout');
    if (proceedCheckoutBtn) {
      proceedCheckoutBtn.addEventListener('click', () => {
        if (this.items.length === 0) {
          if (window.showToast) window.showToast('আপনার শপিং ব্যাগটি খালি!', 'error');
          return;
        }
        this.closeDrawer();
        if (window.Checkout && window.Checkout.openModal) {
          window.Checkout.openModal();
        }
      });
    }
  },

  render() {
    const summary = this.getSummary();

    // 1. Update Header Cart Badges
    const badgeElements = document.querySelectorAll('.cart-badge');
    badgeElements.forEach(el => {
      el.textContent = summary.totalItems;
    });

    const drawerCountEl = document.getElementById('drawerItemCount');
    if (drawerCountEl) {
      drawerCountEl.textContent = `${summary.totalItems} টি পণ্য`;
    }

    // 2. Render Items in Drawer
    const itemsContainer = document.getElementById('cartItemsList');
    if (itemsContainer) {
      if (summary.items.length === 0) {
        itemsContainer.innerHTML = `
          <div class="cart-empty-view">
            <div class="icon">🛍️</div>
            <h3>আপনার ব্যাগ খালি</h3>
            <p>আপনার পছন্দের শীতের পোশাক নির্বাচন করুন এবং ব্যাগে যুক্ত করুন।</p>
          </div>
        `;
      } else {
        itemsContainer.innerHTML = summary.items.map(item => `
          <div class="cart-item" data-key="${item.key}">
            <button class="cart-item-remove" onclick="Cart.removeItem('${item.key}')" title="মুছে ফেলুন">✕</button>
            <img src="${item.image}" alt="${item.name}" class="cart-item-img" onerror="this.src='https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=400&q=80'">
            <div class="cart-item-info">
              <h4 class="cart-item-title">${item.name}</h4>
              <div class="cart-item-meta">
                <span>সাইজ: ${item.size}</span>
                <span>রং: ${item.color}</span>
              </div>
              <div class="cart-item-bottom">
                <span class="cart-item-price">৳${(item.price * item.quantity).toLocaleString('bn-BD')}</span>
                <div class="qty-stepper">
                  <button class="qty-btn" onclick="Cart.updateQuantity('${item.key}', ${item.quantity - 1})">-</button>
                  <span class="qty-value">${item.quantity}</span>
                  <button class="qty-btn" onclick="Cart.updateQuantity('${item.key}', ${item.quantity + 1})">+</button>
                </div>
              </div>
            </div>
          </div>
        `).join('');
      }
    }

    // 3. Render Coupon Display
    const couponAppliedContainer = document.getElementById('couponAppliedBox');
    const couponInputBox = document.getElementById('cartCouponForm');
    if (couponAppliedContainer && couponInputBox) {
      if (summary.coupon) {
        couponInputBox.style.display = 'none';
        couponAppliedContainer.style.display = 'flex';
        couponAppliedContainer.innerHTML = `
          <span>🏷️ কুপন: <strong>${summary.coupon}</strong> (৳${summary.discount.toLocaleString('bn-BD')} ছাড়)</span>
          <span class="btn-remove-coupon" onclick="Cart.removeCoupon()" title="কুপন মুছুন">✕ বাতিল</span>
        `;
      } else {
        couponInputBox.style.display = 'flex';
        couponAppliedContainer.style.display = 'none';
      }
    }

    // 4. Update Delivery Radios
    const radioDhaka = document.getElementById('deliveryDhaka');
    const radioOutside = document.getElementById('deliveryOutside');
    if (radioDhaka && radioOutside) {
      if (summary.deliveryArea === 'outside') {
        radioOutside.checked = true;
      } else {
        radioDhaka.checked = true;
      }
    }

    // 5. Render Totals
    const subtotalEl = document.getElementById('cartSubtotal');
    const discountEl = document.getElementById('cartDiscount');
    const discountRow = document.getElementById('cartDiscountRow');
    const deliveryEl = document.getElementById('cartDeliveryFee');
    const grandTotalEl = document.getElementById('cartGrandTotal');
    const checkoutBtn = document.getElementById('btnProceedCheckout');

    if (subtotalEl) subtotalEl.textContent = `৳${summary.subtotal.toLocaleString('bn-BD')}`;
    if (discountEl) discountEl.textContent = `-৳${summary.discount.toLocaleString('bn-BD')}`;
    if (discountRow) discountRow.style.display = summary.discount > 0 ? 'flex' : 'none';
    if (deliveryEl) deliveryEl.textContent = `৳${summary.deliveryFee.toLocaleString('bn-BD')}`;
    if (grandTotalEl) grandTotalEl.textContent = `৳${summary.total.toLocaleString('bn-BD')}`;

    if (checkoutBtn) {
      checkoutBtn.disabled = summary.items.length === 0;
    }
  }
};

window.Cart = Cart;
