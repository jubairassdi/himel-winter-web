/**
 * HIMEL WINTER STORE - ADMIN DASHBOARD SCRIPT
 * Manages orders, status updates, product catalog CRUD, and analytics.
 */

const Admin = {
  stats: null,
  orders: [],
  products: [],
  editingProductId: null,
  isProcessingImage: false,
  isAuthenticated: false,

  async init() {
    this.bindEvents();
    const token = Api.getAdminToken ? Api.getAdminToken() : '';
    if (!token) {
      this.showLoginScreen();
      return;
    }

    try {
      await Api.verifyAdminSession();
      this.showDashboard();
      await this.loadDashboardData();
    } catch (err) {
      if (Api.clearAdminToken) Api.clearAdminToken();
      this.showLoginScreen();
    }
  },

  async loadDashboardData() {
    await this.loadOrders();
    if (!this.isAuthenticated) return;
    await this.loadProducts();
    if (!this.isAuthenticated) return;
    await this.loadStats();
  },

  showLoginScreen(errorMsg = '') {
    this.isAuthenticated = false;
    const loginScreen = document.getElementById('adminLoginScreen');
    const dashboardWrap = document.getElementById('adminDashboardWrap');
    const errorEl = document.getElementById('adminLoginError');
    const passwordInput = document.getElementById('adminPasswordInput');

    if (dashboardWrap) dashboardWrap.style.display = 'none';
    if (loginScreen) loginScreen.style.display = 'flex';
    if (errorEl) {
      if (errorMsg) {
        errorEl.textContent = errorMsg;
        errorEl.style.display = 'block';
      } else {
        errorEl.textContent = '';
        errorEl.style.display = 'none';
      }
    }
    if (passwordInput) {
      passwordInput.value = '';
      passwordInput.type = 'password';
      if (typeof passwordInput.focus === 'function') passwordInput.focus();
    }
    const btnToggle = document.getElementById('btnTogglePassword');
    if (btnToggle) {
      btnToggle.setAttribute('aria-pressed', 'false');
      btnToggle.setAttribute('aria-label', 'পাসওয়ার্ড দেখুন বা লুকান');
      btnToggle.setAttribute('title', 'পাসওয়ার্ড দেখুন');
    }
    const toggleIcon = document.getElementById('togglePasswordIcon');
    if (toggleIcon) {
      toggleIcon.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
    }
  },

  showDashboard() {
    this.isAuthenticated = true;
    const loginScreen = document.getElementById('adminLoginScreen');
    const dashboardWrap = document.getElementById('adminDashboardWrap');
    const errorEl = document.getElementById('adminLoginError');

    if (errorEl) {
      errorEl.textContent = '';
      errorEl.style.display = 'none';
    }
    if (loginScreen) loginScreen.style.display = 'none';
    if (dashboardWrap) dashboardWrap.style.display = 'block';
  },

  handleUnauthorized(message) {
    if (!this.isAuthenticated) return;
    this.orders = [];
    this.products = [];
    this.stats = null;
    this.closeModal();
    this.showLoginScreen(message || 'সেশন মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
    if (window.showToast) {
      window.showToast('সেশন মেয়াদ শেষ হয়েছে। আবার লগইন করুন।', 'error');
    }
  },

  async handleLoginSubmit(e) {
    e.preventDefault();
    const passwordInput = document.getElementById('adminPasswordInput');
    const errorEl = document.getElementById('adminLoginError');
    const submitBtn = document.getElementById('btnAdminLogin');
    const submitBtnText = document.getElementById('btnAdminLoginText');
    const password = passwordInput ? passwordInput.value : '';

    if (!password) {
      if (errorEl) {
        errorEl.textContent = 'অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড দিন।';
        errorEl.style.display = 'block';
      }
      if (passwordInput && typeof passwordInput.focus === 'function') passwordInput.focus();
      return;
    }

    if (errorEl) {
      errorEl.textContent = '';
      errorEl.style.display = 'none';
    }
    if (submitBtn) submitBtn.disabled = true;
    if (submitBtnText) submitBtnText.textContent = 'যাচাই করা হচ্ছে...';

    try {
      await Api.adminLogin(password);
      if (passwordInput) passwordInput.value = '';
      this.showDashboard();
      if (window.showToast) window.showToast('অ্যাডমিন প্যানেলে স্বাগতম!', 'success');
      await this.loadDashboardData();
    } catch (err) {
      if (errorEl) {
        errorEl.textContent = (err && err.message) || 'ভুল পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।';
        errorEl.style.display = 'block';
      }
      if (passwordInput && typeof passwordInput.focus === 'function') passwordInput.focus();
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (submitBtnText) submitBtnText.textContent = 'লগইন করুন';
    }
  },

  async logout() {
    if (Api.adminLogout) await Api.adminLogout();
    this.orders = [];
    this.products = [];
    this.stats = null;
    this.closeModal();
    this.showLoginScreen();
    if (window.showToast) window.showToast('সফলভাবে লগআউট হয়েছে।', 'info');
  },

  async loadStats() {
    try {
      const res = await Api.getStats();
      this.stats = res.data;
      this.renderStats();
    } catch (err) {
      console.error('Failed to load stats:', err);
      if (err && (err.isStaticFallback || err.name === 'TypeError' || window.location.protocol === 'file:')) {
        const activeOrders = (this.orders || []).filter(o => o.status !== 'Cancelled');
        this.stats = {
          totalRevenue: activeOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0),
          totalOrders: (this.orders || []).length,
          pendingOrders: (this.orders || []).filter(o => o.status === 'Pending').length,
          totalProducts: (this.products || []).length,
          lowStockCount: (this.products || []).filter(p => typeof p.stock === 'number' && p.stock <= 5).length
        };
        this.renderStats();
      }
    }
  },

  renderStats() {
    if (!this.stats) return;
    const revEl = document.getElementById('statRevenue');
    const ordersEl = document.getElementById('statTotalOrders');
    const pendingEl = document.getElementById('statPendingOrders');
    const productsEl = document.getElementById('statTotalProducts');

    if (revEl) revEl.textContent = `৳${(this.stats.totalRevenue || 0).toLocaleString('bn-BD')}`;
    if (ordersEl) ordersEl.textContent = (this.stats.totalOrders || 0).toLocaleString('bn-BD');
    if (pendingEl) pendingEl.textContent = (this.stats.pendingOrders || 0).toLocaleString('bn-BD');
    if (productsEl) {
      productsEl.textContent = (this.stats.totalProducts || 0).toLocaleString('bn-BD');
      const sub = document.getElementById('statProductsSub');
      if (sub) {
        if (this.stats.lowStockCount > 0) {
          sub.textContent = `${this.stats.lowStockCount} টি পণ্যের স্টক কম!`;
          sub.style.color = '#ef4444';
        } else {
          sub.textContent = 'সব ক্যাটাগরি মিলিয়ে';
          sub.style.color = '#64748b';
        }
      }
    }

    const orderTabBadge = document.getElementById('orderTabBadge');
    if (orderTabBadge) orderTabBadge.textContent = (this.stats.totalOrders || 0).toLocaleString('bn-BD');

    const productTabBadge = document.getElementById('productTabBadge');
    if (productTabBadge) productTabBadge.textContent = (this.stats.totalProducts || 0).toLocaleString('bn-BD');
  },

  getFilteredOrders() {
    const searchEl = document.getElementById('searchOrdersInput');
    const raw = searchEl ? searchEl.value.toLowerCase().trim() : '';
    if (!raw) return this.orders;
    const normalized = window.normalizeBanglaDigits ? window.normalizeBanglaDigits(raw) : raw;
    return this.orders.filter(o => {
      if (!o) return false;
      const cust = o.customer || {};
      return (
        (o.id && o.id.toLowerCase().includes(raw)) ||
        (cust.name && cust.name.toLowerCase().includes(raw)) ||
        (cust.phone && (cust.phone.includes(raw) || cust.phone.includes(normalized))) ||
        (cust.district && cust.district.toLowerCase().includes(raw)) ||
        (cust.address && cust.address.toLowerCase().includes(raw)) ||
        (o.status && o.status.toLowerCase().includes(raw))
      );
    });
  },

  getFilteredProducts() {
    const searchEl = document.getElementById('searchProductsInput');
    const query = searchEl ? searchEl.value.toLowerCase().trim() : '';
    if (!query) return this.products;
    return this.products.filter(p =>
      (p.id && p.id.toLowerCase().includes(query)) ||
      (p.name && p.name.toLowerCase().includes(query)) ||
      (p.nameEn && p.nameEn.toLowerCase().includes(query)) ||
      (p.category && p.category.toLowerCase().includes(query)) ||
      (p.badge && p.badge.toLowerCase().includes(query))
    );
  },

  async loadOrders() {
    const tbody = document.getElementById('ordersTableBody');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px;">অর্ডার লোড হচ্ছে...</td></tr>`;
    }

    try {
      const res = await Api.getOrders();
      this.orders = res.data || [];
      this.renderOrders(this.getFilteredOrders());
    } catch (err) {
      if (err && (err.isStaticFallback || err.name === 'TypeError' || window.location.protocol === 'file:')) {
        try {
          const offlineOrders = JSON.parse(localStorage.getItem('himel_winter_offline_orders') || '[]');
          this.orders = Array.isArray(offlineOrders) ? offlineOrders : [];
        } catch (storageErr) {
          this.orders = [];
        }
        this.renderOrders(this.getFilteredOrders());
        return;
      }
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ef4444; padding:30px;">অর্ডার লোড করা যায়নি: ${window.escapeHtml(err.message)}</td></tr>`;
      }
    }
  },

  renderOrders(list) {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (!list || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:40px; color:#64748b;">কোনো অর্ডার পাওয়া যায়নি।</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(order => {
      const items = order.items || [];
      const itemsText = items.map(i => `${window.escapeHtml(i.name)} (${window.escapeHtml(i.size)}) × ${i.quantity}`).join('<br>');
      const dateStr = order.createdAt ? new Date(order.createdAt).toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) : '';

      const cleanId = window.escapeHtml(order.id);
      const cust = order.customer || {};
      const cleanName = window.escapeHtml(cust.name || 'সম্মানিত গ্রাহক');
      const cleanPhone = window.escapeHtml(cust.phone || '');
      const cleanAddr = window.escapeHtml(cust.address || '');
      const cleanDistrict = window.escapeHtml(cust.district || '');
      const cleanPayment = window.escapeHtml(order.paymentMethod || 'Cash on Delivery');

      return `
        <tr data-order-id="${cleanId}">
          <td>
            <strong>${cleanId}</strong><br>
            <span style="font-size:0.75rem; color:#64748b;">${dateStr}</span>
          </td>
          <td>
            <strong>${cleanName}</strong><br>
            ${cleanPhone ? `<a href="tel:${cleanPhone}" style="color:#0284c7; font-size:0.85rem;">${cleanPhone}</a><br>` : ''}
            <span style="font-size:0.78rem; color:#64748b;">${cleanAddr}${cleanDistrict ? ', ' + cleanDistrict : ''}</span>
          </td>
          <td style="font-size:0.85rem; line-height:1.4;">${itemsText}</td>
          <td>
            <strong style="font-size:1rem; color:#0f172a;">৳${(order.total || 0).toLocaleString('bn-BD')}</strong><br>
            <span style="font-size:0.75rem; color:#64748b;">${cleanPayment}</span>
          </td>
          <td>
            <select class="status-select" data-order-id="${cleanId}" onchange="Admin.changeOrderStatus(this.dataset.orderId, this.value)">
              <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Confirmed" ${order.status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
              <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
              <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
              <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
              <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </td>
          <td>
            <button type="button" class="btn-icon-action view" data-order-id="${cleanId}" onclick="Admin.viewOrderInvoice(this.dataset.orderId)" title="ইনভয়েস দেখুন ও প্রিন্ট করুন" aria-label="ইনভয়েস দেখুন"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></button>
          </td>
        </tr>
      `;
    }).join('');
  },

  async changeOrderStatus(orderId, newStatus) {
    try {
      await Api.updateOrderStatus(orderId, newStatus);
      // Immediately reflect new status in in-memory orders list
      const order = this.orders.find(o => o.id === orderId);
      if (order) order.status = newStatus;

      if (window.showToast) window.showToast(`অর্ডার ${orderId} স্ট্যাটাস পরিবর্তন হয়েছে: ${newStatus}`, 'success');
      await this.loadStats();
      // Reload products catalog too since cancelling restores product stock
      await this.loadProducts();
    } catch (err) {
      if (window.showToast) window.showToast(err.message, 'error');
      await this.loadOrders();
    }
  },

  viewOrderInvoice(orderId) {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) return;

    const modal = document.getElementById('invoiceModal');
    const backdrop = document.getElementById('adminModalBackdrop');
    const content = document.getElementById('invoiceModalContent');

    if (content) {
      const cleanId = window.escapeHtml(order.id);
      const cust = order.customer || {};
      const cleanName = window.escapeHtml(cust.name || 'সম্মানিত গ্রাহক');
      const cleanPhone = window.escapeHtml(cust.phone || '');
      const cleanAddr = window.escapeHtml(cust.address || '');
      const cleanDistrict = window.escapeHtml(cust.district || '');
      const cleanNotes = window.escapeHtml(cust.notes || '');
      const cleanPayment = window.escapeHtml(order.paymentMethod || 'Cash on Delivery');
      const cleanStatus = window.escapeHtml(order.status || 'Pending');
      const cleanCoupon = window.escapeHtml(order.couponCode || 'কুপন');

      content.innerHTML = `
        <div style="text-align:center; margin-bottom:20px; border-bottom:2px dashed #cbd5e1; padding-bottom:15px;">
          <h2 style="font-size:1.4rem; color:#0f172a; margin-bottom:4px;">হিমেল উইন্টার স্টোর (HIMEL)</h2>
          <p style="font-size:0.85rem; color:#64748b;">শীতকালীন পোশাক সম্ভার | গ্রাহক ক্যাশ মেমো / ইনভয়েস</p>
          <div style="display:inline-block; margin-top:8px; padding:4px 12px; background:#e0f2fe; color:#0369a1; border-radius:999px; font-weight:700; font-size:0.85rem;">
            অর্ডার নং: ${cleanId}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px; font-size:0.88rem;">
          <div>
            <strong style="color:#0f172a;">গ্রাহক তথ্য:</strong><br>
            নাম: ${cleanName}<br>
            ${cleanPhone ? `ফোন: ${cleanPhone}<br>` : ''}
            ঠিকানা: ${cleanAddr}${cleanDistrict ? ', ' + cleanDistrict : ''}<br>
            ${cleanNotes ? `<em>নোট: ${cleanNotes}</em>` : ''}
          </div>
          <div style="text-align:right;">
            <strong style="color:#0f172a;">অর্ডার তথ্য:</strong><br>
            তারিখ: ${order.createdAt ? new Date(order.createdAt).toLocaleString('bn-BD') : ''}<br>
            পেমেন্ট: ${cleanPayment}<br>
            বর্তমান অবস্থা: <strong>${cleanStatus}</strong>
          </div>
        </div>

        <table style="width:100%; border-collapse:collapse; margin-bottom:16px; font-size:0.88rem;">
          <thead>
            <tr style="background:#f1f5f9; text-align:left;">
              <th style="padding:8px 10px; border:1px solid #cbd5e1;">বিবরণ</th>
              <th style="padding:8px 10px; border:1px solid #cbd5e1;">সাইজ / রঙ</th>
              <th style="padding:8px 10px; border:1px solid #cbd5e1; text-align:center;">পরিমাণ</th>
              <th style="padding:8px 10px; border:1px solid #cbd5e1; text-align:right;">মূল্য</th>
              <th style="padding:8px 10px; border:1px solid #cbd5e1; text-align:right;">মোট</th>
            </tr>
          </thead>
          <tbody>
            ${(order.items || []).map(it => `
              <tr>
                <td style="padding:8px 10px; border:1px solid #e2e8f0;">${window.escapeHtml(it.name)}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0;">${window.escapeHtml(it.size)} | ${window.escapeHtml(it.color)}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center;">${it.quantity}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:right;">৳${(it.price || 0).toLocaleString('bn-BD')}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:right;">৳${(it.itemTotal || 0).toLocaleString('bn-BD')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="width:260px; margin-left:auto; font-size:0.88rem; line-height:1.7;">
          <div style="display:flex; justify-content:space-between;">
            <span>সাবটোটাল:</span>
            <span>৳${(order.subtotal || 0).toLocaleString('bn-BD')}</span>
          </div>
          ${(order.discount || 0) > 0 ? `
            <div style="display:flex; justify-content:space-between; color:#059669; font-weight:600;">
              <span>ডিসকাউন্ট (${cleanCoupon}):</span>
              <span>-৳${order.discount.toLocaleString('bn-BD')}</span>
            </div>
          ` : ''}
          <div style="display:flex; justify-content:space-between;">
            <span>ডেলিভারি চার্জ:</span>
            <span>৳${(order.deliveryFee || 0).toLocaleString('bn-BD')}</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:1.1rem; font-weight:800; border-top:2px solid #0f172a; padding-top:6px; margin-top:6px;">
            <span>সর্বমোট পরিশোধ:</span>
            <span>৳${(order.total || 0).toLocaleString('bn-BD')}</span>
          </div>
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  },

  // Products CRUD
  async loadProducts() {
    const tbody = document.getElementById('productsTableBody');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px;">পণ্য লোড হচ্ছে...</td></tr>`;
    }

    try {
      const res = await Api.getProducts();
      this.products = res.data || [];
      this.renderProducts(this.getFilteredProducts());
    } catch (err) {
      if (window.fallbackProducts && window.fallbackProducts.length) {
        this.products = [...window.fallbackProducts];
        this.renderProducts(this.getFilteredProducts());
        return;
      }
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ef4444; padding:30px;">পণ্য লোড করা যায়নি: ${window.escapeHtml(err.message)}</td></tr>`;
      }
    }
  },

  renderProducts(list) {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    if (!list || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:40px; color:#64748b;">কোনো পণ্য পাওয়া যায়নি।</td></tr>`;
      return;
    }

    const catLabels = {
      jackets: 'জ্যাকেট',
      hoodies: 'হুডি',
      sweaters: 'সোয়েটার',
      shawls: 'শাল',
      thermal: 'থার্মাল'
    };

    tbody.innerHTML = list.map(product => {
      const isLow = product.stock <= 5;
      const cleanId = window.escapeHtml(product.id);
      const cleanName = window.escapeHtml(product.name);
      const cleanNameEn = window.escapeHtml(product.nameEn || '');
      const cleanCategory = window.escapeHtml(catLabels[product.category] || product.category);
      const cleanSizes = window.escapeHtml((product.sizes || []).join(', '));
      const resolvedImg = window.resolveImagePath ? window.resolveImagePath(product.image) : (product.image || 'assets/images/placeholder.svg');
      const cleanImage = window.escapeHtml(resolvedImg);
      const effPrice = window.getEffectivePrice ? window.getEffectivePrice(product) : (product.salePrice || product.price);
      const hasDiscount = typeof product.salePrice === 'number' && product.salePrice >= 0 && product.salePrice < product.price;

      return `
        <tr data-product-id="${cleanId}">
          <td>
            <div class="table-product-cell">
              <img src="${cleanImage}" alt="${cleanName}" class="table-thumb" onerror="if(!this.dataset.fallback){this.dataset.fallback='1';if(this.src.indexOf('himalayan-jacket')!==-1||'${cleanId}'==='prod-1'){this.src='assets/images/himalayan-jacket.jpg';}else if(/^prod-\d+$/.test('${cleanId}')){this.src='assets/images/products/${cleanId}.jpg';}else{this.src='assets/images/placeholder.svg';}}else if(this.dataset.fallback==='1'){this.dataset.fallback='2';if((this.src.indexOf('himalayan-jacket')!==-1||'${cleanId}'==='prod-1')&&window.HIMALAYAN_JACKET_DATA_URL){this.src=window.HIMALAYAN_JACKET_DATA_URL;}else{this.src='assets/images/placeholder.svg';}}else{this.onerror=null;this.src='assets/images/placeholder.svg';}">
              <div>
                <div class="table-product-title">${cleanName}</div>
                <div class="table-product-sub">${cleanNameEn}</div>
              </div>
            </div>
          </td>
          <td>
            <span style="background:#f1f5f9; padding:4px 8px; border-radius:4px; font-weight:600; font-size:0.8rem;">
              ${cleanCategory}
            </span>
          </td>
          <td>
            <strong>৳${effPrice.toLocaleString('bn-BD')}</strong>
            ${hasDiscount ? `
              <br><span style="text-decoration:line-through; font-size:0.78rem; color:#94a3b8;">৳${product.price.toLocaleString('bn-BD')}</span>
            ` : ''}
          </td>
          <td>
            <span style="font-weight:700; ${isLow ? 'color:#ef4444;' : 'color:#10b981;'}">
              ${product.stock} টি${isLow ? ' (কম)' : ''}
            </span>
          </td>
          <td>
            <span style="font-size:0.8rem; color:#64748b;">
              ${cleanSizes}
            </span>
          </td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn-icon-action" onclick="Admin.openEditProductModal(this.closest('tr').dataset.productId)" title="সম্পাদনা করুন" aria-label="সম্পাদনা করুন"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
              <button type="button" class="btn-icon-action delete" onclick="Admin.confirmDeleteProduct(this.closest('tr').dataset.productId)" title="ডিলিট করুন" aria-label="ডিলিট করুন"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddProductModal() {
    this.editingProductId = null;
    this.isProcessingImage = false;
    const title = document.getElementById('productModalTitle');
    if (title) title.textContent = 'নতুন শীতকালীন পোশাক যোগ করুন';

    const form = document.getElementById('productForm');
    if (form) form.reset();

    const imgHidden = document.getElementById('prodImage');
    if (imgHidden) imgHidden.value = '';
    const imgFile = document.getElementById('prodImageFile');
    if (imgFile) imgFile.value = '';
    this.resetImagePreview();

    const modal = document.getElementById('productModal');
    const backdrop = document.getElementById('adminModalBackdrop');
    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  },

  openEditProductModal(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    this.editingProductId = productId;
    this.isProcessingImage = false;
    const title = document.getElementById('productModalTitle');
    if (title) title.textContent = 'পোশাকের বিবরণ সম্পাদনা করুন';

    // Populate inputs
    document.getElementById('prodName').value = product.name || '';
    document.getElementById('prodNameEn').value = product.nameEn || '';
    document.getElementById('prodCategory').value = product.category || 'jackets';
    document.getElementById('prodPrice').value = product.price ?? '';
    document.getElementById('prodSalePrice').value = product.salePrice ?? '';
    document.getElementById('prodStock').value = product.stock ?? 0;
    document.getElementById('prodSizes').value = (product.sizes || []).join(', ');
    document.getElementById('prodColors').value = (product.colors || []).join(', ');
    document.getElementById('prodImage').value = product.image || '';
    document.getElementById('prodBadge').value = product.badge || '';
    document.getElementById('prodDesc').value = product.description || '';

    const imgFile = document.getElementById('prodImageFile');
    if (imgFile) imgFile.value = '';
    if (product.image) {
      this.setImagePreview(product.image, 'বর্তমান ছবি (পরিবর্তন করতে ক্লিক করুন)');
    } else {
      this.resetImagePreview();
    }

    const modal = document.getElementById('productModal');
    const backdrop = document.getElementById('adminModalBackdrop');
    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  },

  resetImagePreview() {
    const placeholder = document.getElementById('prodImagePlaceholder');
    const previewWrap = document.getElementById('prodImagePreviewWrap');
    const previewImg = document.getElementById('prodImagePreview');
    const dropzone = document.getElementById('prodImageDropzone');
    if (placeholder) placeholder.style.display = '';
    if (previewWrap) previewWrap.style.display = 'none';
    if (previewImg) {
      previewImg.onerror = null;
      previewImg.src = '';
    }
    if (dropzone) dropzone.classList.remove('has-error', 'drag-over');
  },

  setImagePreview(imageSrc, infoText = 'ছবি সংযুক্ত হয়েছে') {
    const placeholder = document.getElementById('prodImagePlaceholder');
    const previewWrap = document.getElementById('prodImagePreviewWrap');
    const previewImg = document.getElementById('prodImagePreview');
    const fileInfo = document.getElementById('prodImageFileInfo');
    const dropzone = document.getElementById('prodImageDropzone');

    const resolvedSrc = window.resolveImagePath ? window.resolveImagePath(imageSrc) : imageSrc;
    if (previewImg) {
      previewImg.onerror = () => {
        previewImg.onerror = null;
        previewImg.src = 'assets/images/placeholder.svg';
      };
      previewImg.src = resolvedSrc;
    }
    if (fileInfo) fileInfo.textContent = infoText;
    if (placeholder) placeholder.style.display = 'none';
    if (previewWrap) previewWrap.style.display = 'flex';
    if (dropzone) dropzone.classList.remove('has-error', 'drag-over');
  },

  compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ছবি ফাইলটি পড়া যায়নি।'));
      reader.onload = (ev) => {
        const rawDataUrl = ev.target && ev.target.result;
        if (!rawDataUrl || typeof rawDataUrl !== 'string') {
          reject(new Error('ছবির ডেটা পাওয়া যায়নি।'));
          return;
        }

        // If canvas is unavailable, use raw data URL directly if within size limit
        if (typeof document === 'undefined' || !document.createElement) {
          resolve(rawDataUrl);
          return;
        }

        const img = new Image();
        img.onerror = () => reject(new Error('সঠিক ইমেজ ফাইল নয়। অনুগ্রহ করে JPG, PNG বা WEBP ছবি দিন।'));
        img.onload = () => {
          try {
            const encodeAt = (maxDim, quality) => {
              let width = img.naturalWidth || img.width || maxDim;
              let height = img.naturalHeight || img.height || maxDim;
              if (width > maxDim || height > maxDim) {
                if (width >= height) {
                  height = Math.round((height * maxDim) / width);
                  width = maxDim;
                } else {
                  width = Math.round((width * maxDim) / height);
                  height = maxDim;
                }
              }
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, width);
              canvas.height = Math.max(1, height);
              const ctx = canvas.getContext('2d');
              if (!ctx) return rawDataUrl;
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              return canvas.toDataURL('image/jpeg', quality);
            };

            let result = encodeAt(800, 0.78);
            if (result.length > 450 * 1024) {
              result = encodeAt(640, 0.68);
            }
            if (result.length > 650 * 1024) {
              result = encodeAt(480, 0.58);
            }
            resolve(result);
          } catch (canvasErr) {
            resolve(rawDataUrl);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  },

  async handleImageFileSelect(file) {
    if (!file) return;

    const isSvg = (file.type && file.type.toLowerCase() === 'image/svg+xml') || /\.svg$/i.test(file.name || '');
    if (isSvg) {
      if (window.showToast) window.showToast('SVG ফরম্যাট অনুমোদিত নয়। অনুগ্রহ করে JPG, PNG বা WEBP ছবি নির্বাচন করুন।', 'error');
      return;
    }

    const hasImageType = file.type && file.type.startsWith('image/');
    const hasImageExt = !file.type && /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name || '');
    if (!hasImageType && !hasImageExt) {
      if (window.showToast) window.showToast('অনুগ্রহ করে শুধুমাত্র ছবির ফাইল (JPG, PNG, WEBP) নির্বাচন করুন।', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      if (window.showToast) window.showToast('ছবির আকার ১৫ মেগাবাইটের বেশি হতে পারবে না।', 'error');
      return;
    }

    if (window.validateImageSafety) {
      const nameCheck = window.validateImageSafety('', { name: file.name || '' });
      if (!nameCheck.valid) {
        if (window.showToast) window.showToast(nameCheck.error, 'error');
        return;
      }
    }

    this.isProcessingImage = true;
    try {
      const dataUrl = await this.compressImageFile(file);
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        throw new Error('ছবি প্রসেস করা যায়নি।');
      }
      if (dataUrl.length > 750 * 1024) {
        throw new Error('ছবিটি অনেক বড়। অনুগ্রহ করে ছোট আকারের ছবি দিন।');
      }

      const hiddenInput = document.getElementById('prodImage');
      if (hiddenInput) hiddenInput.value = dataUrl;

      const approxKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
      this.setImagePreview(dataUrl, `${file.name} (${approxKb} KB)`);
    } catch (err) {
      if (window.showToast) window.showToast(err.message || 'ছবি আপলোড করতে সমস্যা হয়েছে।', 'error');
    } finally {
      this.isProcessingImage = false;
    }
  },

  closeModal() {
    const modals = document.querySelectorAll('.checkout-modal-container, #invoiceModal, #productModal');
    modals.forEach(m => m.classList.remove('active'));
    const backdrop = document.getElementById('adminModalBackdrop');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  },

  async handleProductFormSubmit(e) {
    e.preventDefault();

    const name = document.getElementById('prodName').value.trim();
    const nameEn = document.getElementById('prodNameEn').value.trim();
    const category = document.getElementById('prodCategory').value;
    const price = parseFloat(document.getElementById('prodPrice').value);
    const salePriceInput = document.getElementById('prodSalePrice').value.trim();
    let salePrice = price;
    if (salePriceInput !== '') {
      const parsedSp = parseFloat(salePriceInput);
      if (!isNaN(parsedSp)) salePrice = parsedSp;
    }
    const stock = parseInt(document.getElementById('prodStock').value, 10) || 0;
    const sizes = document.getElementById('prodSizes').value.split(',').map(s => s.trim()).filter(Boolean);
    const colors = document.getElementById('prodColors').value.split(',').map(c => c.trim()).filter(Boolean);
    const image = document.getElementById('prodImage').value.trim();
    const badge = document.getElementById('prodBadge').value.trim();
    const description = document.getElementById('prodDesc').value.trim();

    if (!name || isNaN(price) || price < 0) {
      if (window.showToast) window.showToast('দয়া করে নাম এবং সঠিক মূল্য প্রদান করুন।', 'error');
      return;
    }
    if (salePrice > price) {
      if (window.showToast) window.showToast('ডিসকাউন্ট মূল্য সাধারণ মূল্যের চেয়ে বেশি হতে পারে না।', 'error');
      return;
    }

    if (this.isProcessingImage) {
      if (window.showToast) window.showToast('ছবি প্রসেস হচ্ছে, অনুগ্রহ করে একটু অপেক্ষা করুন।', 'info');
      return;
    }

    if (!image) {
      if (window.showToast) window.showToast('দয়া করে প্রোডাক্টের একটি ছবি আপলোড করুন।', 'error');
      const dropzone = document.getElementById('prodImageDropzone');
      if (dropzone) {
        dropzone.classList.add('has-error');
        dropzone.focus();
      }
      return;
    }

    // Strict image & model safety validation (NO female models, NO human heads/faces)
    if (window.validateImageSafety) {
      const safety = window.validateImageSafety(image, { name, nameEn, description, category, badge });
      if (!safety.valid) {
        if (window.showToast) {
          window.showToast(safety.error, 'error');
        } else {
          alert(safety.error);
        }
        const dropzone = document.getElementById('prodImageDropzone');
        if (dropzone) dropzone.focus();
        return;
      }
    }

    const payload = {
      name,
      nameEn,
      category,
      price,
      salePrice,
      stock,
      sizes: sizes.length ? sizes : ['Free Size'],
      colors: colors.length ? colors : ['Standard'],
      image,
      badge,
      description
    };

    try {
      if (this.editingProductId) {
        await Api.updateProduct(this.editingProductId, payload);
        if (window.showToast) window.showToast('পণ্যটি সফলভাবে হালনাগাদ করা হয়েছে!', 'success');
      } else {
        await Api.createProduct(payload);
        if (window.showToast) window.showToast('নতুন পণ্য সফলভাবে যুক্ত করা হয়েছে!', 'success');
      }

      this.closeModal();
      await this.loadProducts();
      await this.loadStats();
    } catch (err) {
      if (window.showToast) window.showToast(err.message, 'error');
    }
  },

  async confirmDeleteProduct(productId) {
    const product = this.products.find(p => p.id === productId);
    const name = product ? product.name : 'পণ্য';
    
    if (confirm(`আপনি কি নিশ্চিত যে '${name}' মুছে ফেলতে চান?`)) {
      try {
        await Api.deleteProduct(productId);
        if (window.showToast) window.showToast('পণ্যটি সফলভাবে ডিলিট করা হয়েছে।', 'info');
        await this.loadProducts();
        await this.loadStats();
      } catch (err) {
        if (window.showToast) window.showToast(err.message, 'error');
      }
    }
  },

  bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    // Login form & Logout button
    const loginForm = document.getElementById('adminLoginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLoginSubmit(e));
    }

    const btnTogglePassword = document.getElementById('btnTogglePassword');
    const adminPasswordInput = document.getElementById('adminPasswordInput');
    if (btnTogglePassword && adminPasswordInput) {
      btnTogglePassword.addEventListener('click', () => {
        const isPassword = adminPasswordInput.type === 'password';
        adminPasswordInput.type = isPassword ? 'text' : 'password';
        btnTogglePassword.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
        btnTogglePassword.setAttribute('aria-label', isPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন');
        btnTogglePassword.setAttribute('title', isPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন');
        const toggleIcon = document.getElementById('togglePasswordIcon');
        if (toggleIcon) {
          toggleIcon.innerHTML = isPassword
            ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'
            : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
        }
      });
    }
    if (adminPasswordInput && typeof adminPasswordInput.addEventListener === 'function') {
      adminPasswordInput.addEventListener('input', () => {
        const errorEl = document.getElementById('adminLoginError');
        if (errorEl && errorEl.style.display !== 'none') {
          errorEl.textContent = '';
          errorEl.style.display = 'none';
        }
      });
    }

    const btnLogout = document.getElementById('btnAdminLogout');
    if (btnLogout) {
      btnLogout.addEventListener('click', () => this.logout());
    }

    // Tabs
    const tabOrders = document.getElementById('tabBtnOrders');
    const tabProducts = document.getElementById('tabBtnProducts');
    const panelOrders = document.getElementById('panelOrders');
    const panelProducts = document.getElementById('panelProducts');

    if (tabOrders && tabProducts) {
      tabOrders.addEventListener('click', () => {
        tabOrders.classList.add('active');
        tabProducts.classList.remove('active');
        panelOrders.classList.add('active');
        panelProducts.classList.remove('active');
      });

      tabProducts.addEventListener('click', () => {
        tabProducts.classList.add('active');
        tabOrders.classList.remove('active');
        panelProducts.classList.add('active');
        panelOrders.classList.remove('active');
      });
    }

    // Modal close buttons
    const closeProductModalBtn = document.getElementById('closeProductModalBtn');
    if (closeProductModalBtn) closeProductModalBtn.addEventListener('click', () => this.closeModal());

    const closeInvoiceModalBtn = document.getElementById('closeInvoiceModalBtn');
    if (closeInvoiceModalBtn) closeInvoiceModalBtn.addEventListener('click', () => this.closeModal());

    const adminBackdrop = document.getElementById('adminModalBackdrop');
    if (adminBackdrop) adminBackdrop.addEventListener('click', () => this.closeModal());

    // Add Product button
    const btnAdd = document.getElementById('btnOpenAddProduct');
    if (btnAdd) btnAdd.addEventListener('click', () => this.openAddProductModal());

    // Product form submit
    const productForm = document.getElementById('productForm');
    if (productForm) {
      productForm.addEventListener('submit', (e) => this.handleProductFormSubmit(e));
    }

    // Direct image file upload & drag-drop
    const prodImageFile = document.getElementById('prodImageFile');
    const prodImageDropzone = document.getElementById('prodImageDropzone');
    const btnChangeProdImage = document.getElementById('btnChangeProdImage');
    const btnRemoveProdImage = document.getElementById('btnRemoveProdImage');

    if (prodImageFile) {
      prodImageFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) this.handleImageFileSelect(file);
      });
    }

    if (prodImageDropzone && prodImageFile) {
      prodImageDropzone.addEventListener('click', (e) => {
        if (e.target && (e.target.id === 'btnRemoveProdImage' || e.target.closest('#btnRemoveProdImage'))) {
          return;
        }
        prodImageFile.click();
      });

      prodImageDropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          prodImageFile.click();
        }
      });

      prodImageDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        prodImageDropzone.classList.add('drag-over');
      });

      prodImageDropzone.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget || !prodImageDropzone.contains(e.relatedTarget)) {
          prodImageDropzone.classList.remove('drag-over');
        }
      });

      prodImageDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        prodImageDropzone.classList.remove('drag-over');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) this.handleImageFileSelect(file);
      });
    }

    if (btnChangeProdImage && prodImageFile) {
      btnChangeProdImage.addEventListener('click', (e) => {
        e.stopPropagation();
        prodImageFile.click();
      });
    }

    if (btnRemoveProdImage) {
      btnRemoveProdImage.addEventListener('click', (e) => {
        e.stopPropagation();
        const hiddenInput = document.getElementById('prodImage');
        if (hiddenInput) hiddenInput.value = '';
        if (prodImageFile) prodImageFile.value = '';
        this.resetImagePreview();
      });
    }

    // Search inside orders
    const searchOrders = document.getElementById('searchOrdersInput');
    if (searchOrders) {
      searchOrders.addEventListener('input', () => {
        this.renderOrders(this.getFilteredOrders());
      });
    }

    // Search inside products
    const searchProducts = document.getElementById('searchProductsInput');
    if (searchProducts) {
      searchProducts.addEventListener('input', () => {
        this.renderProducts(this.getFilteredProducts());
      });
    }

    // Print Invoice Button
    const btnPrint = document.getElementById('btnPrintInvoice');
    if (btnPrint) {
      btnPrint.addEventListener('click', () => {
        window.print();
      });
    }

    // Keyboard ESC listener
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeModal();
      }
    });
  }
};

window.Admin = Admin;

// Auto initialize safely on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => Admin.init());
} else {
  Admin.init();
}
