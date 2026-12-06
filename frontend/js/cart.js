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
      const parsed = storedItems ? JSON.parse(storedItems) : [];
      this.items = Array.isArray(parsed) ? parsed.filter(i => i && i.key && i.productId && typeof i.quantity === 'number' && !isNaN(i.quantity) && i.quantity > 0) : [];
      this.coupon = localStorage.getItem(this.COUPON_KEY) || '';
      this.deliveryArea = localStorage.getItem(this.DELIVERY_KEY) || 'dhaka';
    } catch (e) {
      this.items = [];
      this.coupon = '';
      this.deliveryArea = 'dhaka';
    }
  },

  saveState() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.items));
    } catch (_) {
      try {
        const compactItems = this.items.map(item => (
          item && typeof item.image === 'string' && item.image.startsWith('data:')
            ? { ...item, image: '' }
            : item
        ));
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(compactItems));
      } catch (_2) {
        // Ignore storage quota errors; in-memory cart remains intact
      }
    }
    try {
      localStorage.setItem(this.COUPON_KEY, this.coupon);
      localStorage.setItem(this.DELIVERY_KEY, this.deliveryArea);
    } catch (_) {}
    this.notifyChange();
  },

  notifyChange() {
    window.dispatchEvent(new CustomEvent('cartChanged', { detail: this.getSummary() }));
  },

  addItem(product, quantity = 1, size = null, color = null) {
    const rawQty = window.normalizeBanglaDigits ? window.normalizeBanglaDigits(quantity) : quantity;
    const parsedQty = parseInt(rawQty, 10);
    const validQty = (!isNaN(parsedQty) && parsedQty > 0) ? parsedQty : 1;

    const chosenSize = size || (product.sizes && product.sizes[0]) || 'Free Size';
    const chosenColor = color || (product.colors && product.colors[0]) || 'Standard';
    const itemKey = `${product.id}__${chosenSize}__${chosenColor}`;

    const existingIndex = this.items.findIndex(i => i.key === itemKey);
    const price = window.getEffectivePrice ? window.getEffectivePrice(product) : (product.salePrice || product.price);
    const currentQtyInThisVariant = existingIndex > -1 ? this.items[existingIndex].quantity : 0;
    const targetQtyInThisVariant = currentQtyInThisVariant + validQty;

    // Check total quantity across ALL variants of this product already in cart
    const otherVariantsTotalQty = this.items
      .filter(i => i.productId === product.id && i.key !== itemKey)
      .reduce((sum, i) => sum + i.quantity, 0);

    if (typeof product.stock === 'number' && (otherVariantsTotalQty + targetQtyInThisVariant > product.stock)) {
      throw new Error(`সর্বোচ্চ স্টক উপলব্ধ: ${product.stock} টি (ইতিমধ্যে ব্যাগে আছে: ${otherVariantsTotalQty + currentQtyInThisVariant} টি)`);
    }

    if (existingIndex > -1) {
      this.items[existingIndex].quantity = targetQtyInThisVariant;
    } else {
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
        quantity: validQty,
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

    const raw = window.normalizeBanglaDigits ? window.normalizeBanglaDigits(newQuantity) : newQuantity;
    const qty = parseInt(raw, 10);
    if (isNaN(qty) || qty <= 0) {
      this.removeItem(itemKey);
      return;
    }

    // Check against total stock for this product across variants
    const otherVariantsTotalQty = this.items
      .filter(i => i.productId === item.productId && i.key !== itemKey)
      .reduce((sum, i) => sum + i.quantity, 0);

    if (typeof item.stock === 'number' && (otherVariantsTotalQty + qty > item.stock)) {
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

  syncWithProducts(productsList) {
    if (!Array.isArray(productsList) || productsList.length === 0 || this.items.length === 0) return;

    const productMap = new Map();
    for (const p of productsList) {
      if (p && p.id) productMap.set(p.id, p);
    }

    let changed = false;
    const updatedItems = [];
    const usedQtyByProduct = {};

    for (const item of this.items) {
      const fresh = productMap.get(item.productId);
      if (!fresh) {
        updatedItems.push(item);
        continue;
      }

      const freshPrice = window.getEffectivePrice
        ? window.getEffectivePrice(fresh)
        : (typeof fresh.salePrice === 'number' ? fresh.salePrice : fresh.price);
      const freshStock = typeof fresh.stock === 'number' ? fresh.stock : item.stock;

      if (typeof freshStock === 'number' && freshStock <= 0) {
        changed = true;
        continue;
      }

      let targetQty = item.quantity;
      if (typeof freshStock === 'number') {
        const alreadyUsed = usedQtyByProduct[item.productId] || 0;
        const remaining = Math.max(0, freshStock - alreadyUsed);
        if (remaining <= 0) {
          changed = true;
          continue;
        }
        if (targetQty > remaining) {
          targetQty = remaining;
          changed = true;
        }
        usedQtyByProduct[item.productId] = alreadyUsed + targetQty;
      }

      if (
        item.price !== freshPrice ||
        item.originalPrice !== fresh.price ||
        item.stock !== freshStock ||
        item.name !== fresh.name ||
        item.image !== fresh.image ||
        item.quantity !== targetQty
      ) {
        changed = true;
      }

      updatedItems.push({
        ...item,
        name: fresh.name,
        nameEn: fresh.nameEn,
        price: freshPrice,
        originalPrice: fresh.price,
        image: fresh.image,
        stock: freshStock,
        quantity: targetQty
      });
    }

    if (changed) {
      this.items = updatedItems;
      this.saveState();
      this.render();
    }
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
          if (window.showToast) window.showToast('কুপন কোড সফলভাবে যোগ করা হয়েছে!', 'success');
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
            <h3>আপনার ব্যাগ খালি</h3>
            <p>আপনার পছন্দের শীতের পোশাক নির্বাচন করুন এবং ব্যাগে যুক্ত করুন।</p>
          </div>
        `;
      } else {
        itemsContainer.innerHTML = summary.items.map(item => {
          const cleanName = window.escapeHtml(item.name);
          const cleanKey = window.escapeHtml(item.key);
          const cleanSize = window.escapeHtml(item.size);
          const cleanColor = window.escapeHtml(item.color);
          const resolvedSrc = window.resolveImagePath ? window.resolveImagePath(item.image) : (item.image || 'assets/images/placeholder.svg');
          const cleanImg = window.escapeHtml(resolvedSrc);
          const cleanProductId = window.escapeHtml(item.productId);
          return `
            <div class="cart-item" data-key="${cleanKey}">
              <button type="button" class="cart-item-remove" onclick="Cart.removeItem(this.closest('.cart-item').dataset.key)" title="মুছে ফেলুন">✕</button>
              <img src="${cleanImg}" alt="${cleanName}" class="cart-item-img" data-product-id="${cleanProductId}" onerror="if(!this.dataset.fallback){this.dataset.fallback=1;if((this.src.indexOf('himalayan-jacket')!==-1||this.dataset.productId==='prod-1')&&window.HIMALAYAN_JACKET_DATA_URL){this.src=window.HIMALAYAN_JACKET_DATA_URL;}else{this.src='assets/images/placeholder.svg';}}else{this.onerror=null;this.src='assets/images/placeholder.svg';}">
              <div class="cart-item-info">
                <h4 class="cart-item-title">${cleanName}</h4>
                <div class="cart-item-meta">
                  <span>সাইজ: ${cleanSize}</span>
                  <span>রং: ${cleanColor}</span>
                </div>
                <div class="cart-item-bottom">
                  <span class="cart-item-price">৳${(item.price * item.quantity).toLocaleString('bn-BD')}</span>
                  <div class="qty-stepper">
                    <button type="button" class="qty-btn" onclick="Cart.updateQuantity(this.closest('.cart-item').dataset.key, ${item.quantity - 1})">-</button>
                    <span class="qty-value">${item.quantity}</span>
                    <button type="button" class="qty-btn" onclick="Cart.updateQuantity(this.closest('.cart-item').dataset.key, ${item.quantity + 1})">+</button>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 3. Render Coupon Display
    const couponAppliedContainer = document.getElementById('couponAppliedBox');
    const couponInputBox = document.getElementById('cartCouponForm');
    if (couponAppliedContainer && couponInputBox) {
      if (summary.coupon) {
        couponInputBox.style.display = 'none';
        couponAppliedContainer.style.display = 'flex';
        const cleanCoupon = window.escapeHtml ? window.escapeHtml(summary.coupon) : summary.coupon;
        couponAppliedContainer.innerHTML = `
          <span>কুপন: <strong>${cleanCoupon}</strong> (৳${summary.discount.toLocaleString('bn-BD')} ছাড়)</span>
          <span class="btn-remove-coupon" onclick="Cart.removeCoupon()" title="কুপন মুছুন">বাতিল</span>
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
