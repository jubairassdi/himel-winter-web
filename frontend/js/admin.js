/**
 * HIMEL WINTER STORE - ADMIN DASHBOARD SCRIPT
 * Manages orders, status updates, product catalog CRUD, and analytics.
 */

const Admin = {
  stats: null,
  orders: [],
  products: [],
  editingProductId: null,

  async init() {
    this.bindEvents();
    await this.loadStats();
    await this.loadOrders();
    await this.loadProducts();
  },

  async loadStats() {
    try {
      const res = await Api.getStats();
      this.stats = res.data;
      this.renderStats();
    } catch (err) {
      console.error('Failed to load stats:', err);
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
      if (sub && this.stats.lowStockCount > 0) {
        sub.textContent = `⚠️ ${this.stats.lowStockCount} টি পণ্যের স্টক কম!`;
        sub.style.color = '#ef4444';
      }
    }

    const orderTabBadge = document.getElementById('orderTabBadge');
    if (orderTabBadge) orderTabBadge.textContent = this.stats.totalOrders;

    const productTabBadge = document.getElementById('productTabBadge');
    if (productTabBadge) productTabBadge.textContent = this.stats.totalProducts;
  },

  async loadOrders() {
    const tbody = document.getElementById('ordersTableBody');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px;">অর্ডার লোড হচ্ছে...</td></tr>`;
    }

    try {
      const res = await Api.getOrders();
      this.orders = res.data || [];
      this.renderOrders(this.orders);
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#ef4444; padding:30px;">অর্ডার লোড করা যায়নি: ${err.message}</td></tr>`;
      }
    }
  },

  renderOrders(list) {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (!list || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:40px; color:#64748b;">কোনো অর্ডার পাওয়া যায়নি।</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(order => {
      const itemsText = order.items.map(i => `${i.name} (${i.size}) × ${i.quantity}`).join('<br>');
      const dateStr = new Date(order.createdAt).toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      return `
        <tr>
          <td>
            <strong>${order.id}</strong><br>
            <span style="font-size:0.75rem; color:#64748b;">${dateStr}</span>
          </td>
          <td>
            <strong>${order.customer.name}</strong><br>
            <a href="tel:${order.customer.phone}" style="color:#0284c7; font-size:0.85rem;">📞 ${order.customer.phone}</a><br>
            <span style="font-size:0.78rem; color:#64748b;">${order.customer.address}, ${order.customer.district || ''}</span>
          </td>
          <td style="font-size:0.85rem; line-height:1.4;">${itemsText}</td>
          <td>
            <strong style="font-size:1rem; color:#0f172a;">৳${order.total.toLocaleString('bn-BD')}</strong><br>
            <span style="font-size:0.75rem; color:#64748b;">${order.paymentMethod}</span>
          </td>
          <td>
            <select class="status-select" onchange="Admin.changeOrderStatus('${order.id}', this.value)">
              <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>⏳ Pending</option>
              <option value="Confirmed" ${order.status === 'Confirmed' ? 'selected' : ''}>✓ Confirmed</option>
              <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>⚙️ Processing</option>
              <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>🚚 Shipped</option>
              <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>🎉 Delivered</option>
              <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>✕ Cancelled</option>
            </select>
          </td>
          <td>
            <button class="btn-icon-action view" onclick="Admin.viewOrderInvoice('${order.id}')" title="ইনভয়েস দেখুন ও প্রিন্ট করুন">📄</button>
          </td>
        </tr>
      `;
    }).join('');
  },

  async changeOrderStatus(orderId, newStatus) {
    try {
      await Api.updateOrderStatus(orderId, newStatus);
      if (window.showToast) window.showToast(`অর্ডার ${orderId} স্ট্যাটাস পরিবর্তন হয়েছে: ${newStatus}`, 'success');
      await this.loadStats();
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
      content.innerHTML = `
        <div style="text-align:center; margin-bottom:20px; border-bottom:2px dashed #cbd5e1; padding-bottom:15px;">
          <h2 style="font-size:1.4rem; color:#0f172a; margin-bottom:4px;">❄️ হিমেল উইন্টার স্টোর (HIMEL)</h2>
          <p style="font-size:0.85rem; color:#64748b;">শীতকালীন পোশাক সম্ভার | গ্রাহক ক্যাশ মেমো / ইনভয়েস</p>
          <div style="display:inline-block; margin-top:8px; padding:4px 12px; background:#e0f2fe; color:#0369a1; border-radius:999px; font-weight:700; font-size:0.85rem;">
            অর্ডার নং: ${order.id}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px; font-size:0.88rem;">
          <div>
            <strong style="color:#0f172a;">গ্রাহক তথ্য:</strong><br>
            নাম: ${order.customer.name}<br>
            ফোন: ${order.customer.phone}<br>
            ঠিকানা: ${order.customer.address}, ${order.customer.district || ''}<br>
            ${order.customer.notes ? `<em>নোট: ${order.customer.notes}</em>` : ''}
          </div>
          <div style="text-align:right;">
            <strong style="color:#0f172a;">অর্ডার তথ্য:</strong><br>
            তারিখ: ${new Date(order.createdAt).toLocaleString('bn-BD')}<br>
            পেমেন্ট: ${order.paymentMethod}<br>
            বর্তমান অবস্থা: <strong>${order.status}</strong>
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
            ${order.items.map(it => `
              <tr>
                <td style="padding:8px 10px; border:1px solid #e2e8f0;">${it.name}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0;">${it.size} | ${it.color}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center;">${it.quantity}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:right;">৳${it.price.toLocaleString('bn-BD')}</td>
                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:right;">৳${it.itemTotal.toLocaleString('bn-BD')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="width:260px; margin-left:auto; font-size:0.88rem; line-height:1.7;">
          <div style="display:flex; justify-content:space-between;">
            <span>সাবটোটাল:</span>
            <span>৳${order.subtotal.toLocaleString('bn-BD')}</span>
          </div>
          ${order.discount > 0 ? `
            <div style="display:flex; justify-content:space-between; color:#059669; font-weight:600;">
              <span>ডিসকাউন্ট (${order.couponCode || 'কুপন'}):</span>
              <span>-৳${order.discount.toLocaleString('bn-BD')}</span>
            </div>
          ` : ''}
          <div style="display:flex; justify-content:space-between;">
            <span>ডেলিভারি চার্জ:</span>
            <span>৳${order.deliveryFee.toLocaleString('bn-BD')}</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:1.1rem; font-weight:800; border-top:2px solid #0f172a; padding-top:6px; margin-top:6px;">
            <span>সর্বমোট পরিশোধ:</span>
            <span>৳${order.total.toLocaleString('bn-BD')}</span>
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
      this.renderProducts(this.products);
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ef4444; padding:30px;">পণ্য লোড করা যায়নি: ${err.message}</td></tr>`;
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
      return `
        <tr>
          <td>
            <div class="table-product-cell">
              <img src="${product.image}" alt="${product.name}" class="table-thumb" onerror="this.src='https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=200&q=80'">
              <div>
                <div class="table-product-title">${product.name}</div>
                <div class="table-product-sub">${product.nameEn || ''}</div>
              </div>
            </div>
          </td>
          <td>
            <span style="background:#f1f5f9; padding:4px 8px; border-radius:4px; font-weight:600; font-size:0.8rem;">
              ${catLabels[product.category] || product.category}
            </span>
          </td>
          <td>
            <strong>৳${(product.salePrice || product.price).toLocaleString('bn-BD')}</strong>
            ${product.salePrice && product.salePrice < product.price ? `
              <br><span style="text-decoration:line-through; font-size:0.78rem; color:#94a3b8;">৳${product.price.toLocaleString('bn-BD')}</span>
            ` : ''}
          </td>
          <td>
            <span style="font-weight:700; ${isLow ? 'color:#ef4444;' : 'color:#10b981;'}">
              ${product.stock} টি ${isLow ? '⚠️' : ''}
            </span>
          </td>
          <td>
            <span style="font-size:0.8rem; color:#64748b;">
              ${(product.sizes || []).join(', ')}
            </span>
          </td>
          <td>
            <div class="table-actions">
              <button class="btn-icon-action" onclick="Admin.openEditProductModal('${product.id}')" title="সম্পাদনা করুন">✏️</button>
              <button class="btn-icon-action delete" onclick="Admin.confirmDeleteProduct('${product.id}')" title="ডিলিট করুন">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddProductModal() {
    this.editingProductId = null;
    const title = document.getElementById('productModalTitle');
    if (title) title.textContent = 'নতুন শীতকালীন পোশাক যোগ করুন';

    const form = document.getElementById('productForm');
    if (form) form.reset();

    const modal = document.getElementById('productModal');
    const backdrop = document.getElementById('adminModalBackdrop');
    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  },

  openEditProductModal(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    this.editingProductId = productId;
    const title = document.getElementById('productModalTitle');
    if (title) title.textContent = 'পোশাকের বিবরণ সম্পাদনা করুন';

    // Populate inputs
    document.getElementById('prodName').value = product.name || '';
    document.getElementById('prodNameEn').value = product.nameEn || '';
    document.getElementById('prodCategory').value = product.category || 'jackets';
    document.getElementById('prodPrice').value = product.price || '';
    document.getElementById('prodSalePrice').value = product.salePrice || '';
    document.getElementById('prodStock').value = product.stock || 0;
    document.getElementById('prodSizes').value = (product.sizes || []).join(', ');
    document.getElementById('prodColors').value = (product.colors || []).join(', ');
    document.getElementById('prodImage').value = product.image || '';
    document.getElementById('prodBadge').value = product.badge || '';
    document.getElementById('prodDesc').value = product.description || '';

    const modal = document.getElementById('productModal');
    const backdrop = document.getElementById('adminModalBackdrop');
    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  },

  closeModal() {
    const modals = document.querySelectorAll('.checkout-modal-container, #invoiceModal, #productModal');
    modals.forEach(m => m.classList.remove('active'));
    const backdrop = document.getElementById('adminModalBackdrop');
    if (backdrop) backdrop.classList.remove('active');
  },

  async handleProductFormSubmit(e) {
    e.preventDefault();

    const name = document.getElementById('prodName').value.trim();
    const nameEn = document.getElementById('prodNameEn').value.trim();
    const category = document.getElementById('prodCategory').value;
    const price = parseFloat(document.getElementById('prodPrice').value);
    const salePrice = parseFloat(document.getElementById('prodSalePrice').value) || price;
    const stock = parseInt(document.getElementById('prodStock').value, 10) || 0;
    const sizes = document.getElementById('prodSizes').value.split(',').map(s => s.trim()).filter(Boolean);
    const colors = document.getElementById('prodColors').value.split(',').map(c => c.trim()).filter(Boolean);
    const image = document.getElementById('prodImage').value.trim();
    const badge = document.getElementById('prodBadge').value.trim();
    const description = document.getElementById('prodDesc').value.trim();

    if (!name || isNaN(price)) {
      if (window.showToast) window.showToast('দয়া করে নাম এবং সঠিক মূল্য প্রদান করুন।', 'error');
      return;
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

    // Search inside orders
    const searchOrders = document.getElementById('searchOrdersInput');
    if (searchOrders) {
      searchOrders.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        const filtered = this.orders.filter(o => 
          o.id.toLowerCase().includes(query) ||
          (o.customer.name && o.customer.name.toLowerCase().includes(query)) ||
          (o.customer.phone && o.customer.phone.includes(query))
        );
        this.renderOrders(filtered);
      });
    }

    // Search inside products
    const searchProducts = document.getElementById('searchProductsInput');
    if (searchProducts) {
      searchProducts.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        const filtered = this.products.filter(p => 
          p.name.toLowerCase().includes(query) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(query)) ||
          (p.category && p.category.toLowerCase().includes(query))
        );
        this.renderProducts(filtered);
      });
    }

    // Print Invoice Button
    const btnPrint = document.getElementById('btnPrintInvoice');
    if (btnPrint) {
      btnPrint.addEventListener('click', () => {
        window.print();
      });
    }
  }
};

window.Admin = Admin;

document.addEventListener('DOMContentLoaded', () => {
  Admin.init();
});
