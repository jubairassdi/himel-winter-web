/**
 * HIMEL WINTER STORE - CHECKOUT MODULE
 * Handles checkout form validation, order submission, and order receipt modal.
 */

const Checkout = {
  selectedPayment: 'Cash on Delivery',
  isSubmitting: false,

  init() {
    this.bindEvents();
    window.addEventListener('cartChanged', () => {
      this.updateCheckoutSummary();
    });
  },

  openModal() {
    const summary = Cart.getSummary();
    if (summary.items.length === 0) {
      if (window.showToast) window.showToast('আপনার ব্যাগ খালি, অনুগ্রহ করে পণ্য যোগ করুন।', 'error');
      return;
    }

    // Sync district dropdown with Cart.deliveryArea (Cart.deliveryArea is the source of truth)
    const districtSelect = document.getElementById('custDistrict');
    if (districtSelect && window.Cart) {
      if (window.Cart.deliveryArea === 'outside') {
        if (/ঢাকা|dhaka/i.test(districtSelect.value)) {
          districtSelect.value = 'অন্যান্য জেলা (Other District)';
        }
      } else {
        if (!/ঢাকা|dhaka/i.test(districtSelect.value)) {
          districtSelect.value = 'ঢাকা (Dhaka)';
        }
      }
    }

    this.updateCheckoutSummary();
    const modal = document.getElementById('checkoutModal');
    const backdrop = document.getElementById('checkoutBackdrop');
    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  closeModal() {
    const modal = document.getElementById('checkoutModal');
    const backdrop = document.getElementById('checkoutBackdrop');
    if (modal) modal.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  },

  updateCheckoutSummary() {
    const summary = Cart.getSummary();
    const summaryContainer = document.getElementById('checkoutItemsReview');
    const totalEl = document.getElementById('checkoutModalTotal');

    if (summaryContainer) {
      const itemsHtml = summary.items.map(i => `
        <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.88rem;">
          <span>${window.escapeHtml(i.name)} (${window.escapeHtml(i.size)}, ${window.escapeHtml(i.color)}) × <strong>${i.quantity}</strong></span>
          <strong>৳${(i.price * i.quantity).toLocaleString('bn-BD')}</strong>
        </div>
      `).join('');

      const discountHtml = summary.discount > 0 ? `
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem; color:#059669; font-weight:600;">
          <span>ডিসকাউন্ট (${window.escapeHtml(summary.coupon)}):</span>
          <span>-৳${summary.discount.toLocaleString('bn-BD')}</span>
        </div>
      ` : '';

      const deliveryHtml = `
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem; color:#64748b;">
          <span>ডেলিভারি চার্জ (${summary.deliveryArea === 'outside' ? 'ঢাকার বাইরে' : 'ঢাকা সিটি'}):</span>
          <span>৳${summary.deliveryFee.toLocaleString('bn-BD')}</span>
        </div>
      `;

      summaryContainer.innerHTML = itemsHtml + '<div style="border-top:1px dashed #cbd5e1; margin-top:8px; padding-top:8px;">' + discountHtml + deliveryHtml + '</div>';
    }

    if (totalEl) {
      totalEl.textContent = `৳${summary.total.toLocaleString('bn-BD')}`;
    }
  },

  bindEvents() {
    const closeBtn = document.getElementById('closeCheckoutBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeModal());
    }

    const backdrop = document.getElementById('checkoutBackdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => this.closeModal());
    }

    // Sync delivery area whenever user switches district dropdown
    const districtSelect = document.getElementById('custDistrict');
    if (districtSelect) {
      districtSelect.addEventListener('change', (e) => {
        const isDhaka = /ঢাকা|dhaka/i.test(e.target.value);
        if (window.Cart) {
          window.Cart.setDeliveryArea(isDhaka ? 'dhaka' : 'outside');
        }
        this.updateCheckoutSummary();
      });
    }

    // Payment option selection
    const paymentLabels = document.querySelectorAll('.payment-card-label');
    paymentLabels.forEach(label => {
      label.addEventListener('click', () => {
        paymentLabels.forEach(l => l.classList.remove('selected'));
        label.classList.add('selected');
        const radio = label.querySelector('input[type="radio"]');
        if (radio) {
          radio.checked = true;
          this.selectedPayment = radio.value;
        }
      });
    });

    // Form submit
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
      checkoutForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleOrderSubmit();
      });
    }

    // Success Modal Close
    const closeSuccessBtn = document.getElementById('closeSuccessModalBtn');
    if (closeSuccessBtn) {
      closeSuccessBtn.addEventListener('click', () => this.closeSuccessModal());
    }

    const successBackdrop = document.getElementById('successBackdrop');
    if (successBackdrop) {
      successBackdrop.addEventListener('click', () => this.closeSuccessModal());
    }

    // Keyboard ESC listener
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const successModal = document.getElementById('orderSuccessModal');
        if (successModal && successModal.classList.contains('active')) {
          this.closeSuccessModal();
          return;
        }
        const checkoutModal = document.getElementById('checkoutModal');
        if (checkoutModal && checkoutModal.classList.contains('active')) {
          this.closeModal();
        }
      }
    });
  },

  async handleOrderSubmit() {
    if (this.isSubmitting) return;

    const nameInput = document.getElementById('custName');
    const phoneInput = document.getElementById('custPhone');
    const addressInput = document.getElementById('custAddress');
    const districtInput = document.getElementById('custDistrict');
    const notesInput = document.getElementById('custNotes');
    const submitBtn = document.getElementById('btnSubmitOrder');

    const name = nameInput ? nameInput.value.trim() : '';
    const rawPhone = phoneInput ? phoneInput.value.trim() : '';
    const address = addressInput ? addressInput.value.trim() : '';
    const district = districtInput ? districtInput.value.trim() : 'ঢাকা (Dhaka)';
    const notes = notesInput ? notesInput.value.trim() : '';

    // Validation
    if (!name) {
      if (window.showToast) window.showToast('দয়া করে আপনার পূর্ণ নাম লিখুন।', 'error');
      nameInput.focus();
      return;
    }

    // Normalize Bengali numerals to standard numbers for Bangladeshi users
    const cleanedDigits = window.normalizeBanglaDigits ? window.normalizeBanglaDigits(rawPhone).replace(/[\s-]/g, '') : rawPhone.replace(/[\s-]/g, '');
    const normalizedPhone = cleanedDigits.replace(/^(?:\+?88|0088)?/, '');
    if (!normalizedPhone || !/^01[3-9]\d{8}$/.test(normalizedPhone)) {
      if (window.showToast) window.showToast('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)', 'error');
      phoneInput.focus();
      return;
    }

    if (!address || address.length < 5) {
      if (window.showToast) window.showToast('দয়া করে বিস্তারিত ডেলিভারির ঠিকানা লিখুন (রোড, বাড়ি নং, এলাকা)', 'error');
      addressInput.focus();
      return;
    }

    const summary = Cart.getSummary();
    if (summary.items.length === 0) {
      if (window.showToast) window.showToast('আপনার ব্যাগ খালি!', 'error');
      return;
    }

    const orderPayload = {
      customer: {
        name,
        phone: normalizedPhone,
        address,
        district,
        notes
      },
      items: summary.items.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        size: item.size,
        color: item.color
      })),
      couponCode: summary.coupon,
      deliveryFee: summary.deliveryFee,
      paymentMethod: this.selectedPayment
    };

    try {
      this.isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'অর্ডার প্রসেস হচ্ছে...';
      }

      const response = await Api.createOrder(orderPayload);
      if (response.success && response.data) {
        this._completeOrderUI(response.data, nameInput, phoneInput, addressInput, notesInput);
      }
    } catch (err) {
      const isOfflineFallback = Boolean(
        err && (err.isStaticFallback || err.name === 'TypeError' || window.location.protocol === 'file:')
      );

      if (isOfflineFallback) {
        const offlineOrder = {
          id: `ORD-DEMO-${Date.now().toString().slice(-6)}`,
          customer: orderPayload.customer,
          items: summary.items.map(it => ({
            productId: it.productId,
            name: it.name,
            size: it.size,
            color: it.color,
            quantity: it.quantity,
            price: it.price,
            itemTotal: it.price * it.quantity
          })),
          subtotal: summary.subtotal,
          discount: summary.discount,
          couponCode: summary.coupon,
          deliveryFee: summary.deliveryFee,
          total: summary.total,
          paymentMethod: orderPayload.paymentMethod,
          status: 'Pending',
          isOfflineDemo: true,
          createdAt: new Date().toISOString()
        };

        try {
          const existing = JSON.parse(localStorage.getItem('himel_winter_offline_orders') || '[]');
          existing.unshift(offlineOrder);
          localStorage.setItem('himel_winter_offline_orders', JSON.stringify(existing.slice(0, 50)));
        } catch (storageErr) {
          // ignore storage quota errors
        }

        this._completeOrderUI(offlineOrder, nameInput, phoneInput, addressInput, notesInput);
        if (window.showToast) {
          window.showToast('স্ট্যাটিক প্রিভিউ মোডে ডেমো অর্ডার সংরক্ষিত হয়েছে।', 'info');
        }
        return;
      }

      if (window.showToast) {
        window.showToast(err.message || 'অর্ডার করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
      }
    } finally {
      this.isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'অর্ডার নিশ্চিত করুন (Confirm Order)';
      }
    }
  },

  _completeOrderUI(orderData, nameInput, phoneInput, addressInput, notesInput) {
    Cart.clearCart();
    this.closeModal();

    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
    if (addressInput) addressInput.value = '';
    if (notesInput) notesInput.value = '';

    this.showSuccessModal(orderData);

    if (window.App && window.App.loadProducts) {
      window.App.loadProducts();
    }
  },

  showSuccessModal(order) {
    const modal = document.getElementById('orderSuccessModal');
    const backdrop = document.getElementById('successBackdrop');
    const orderIdEl = document.getElementById('successOrderId');
    const invoiceBox = document.getElementById('successInvoiceContent');

    if (orderIdEl) {
      orderIdEl.textContent = `অর্ডার নং: ${order.id}`;
    }

    if (invoiceBox) {
      const cust = order.customer || {};
      const cleanCustName = window.escapeHtml(cust.name || 'সম্মানিত গ্রাহক');
      const cleanCustPhone = window.escapeHtml(cust.phone || '');
      const cleanCustAddr = window.escapeHtml(cust.address || '');
      const cleanCustDistrict = window.escapeHtml(cust.district || '');
      const cleanPayment = window.escapeHtml(order.paymentMethod || 'Cash on Delivery');
      const cleanCoupon = window.escapeHtml(order.couponCode || '');

      invoiceBox.innerHTML = `
        <div class="invoice-header">গ্রাহকের বিবরণ: ${cleanCustName} | ${cleanCustPhone}</div>
        <div style="font-size:0.85rem; color:#475569; margin-bottom:12px;">
          ডেলিভারি ঠিকানা: ${cleanCustAddr}, ${cleanCustDistrict}
        </div>
        <div style="font-size:0.85rem; color:#475569; margin-bottom:12px;">
          পেমেন্ট মাধ্যম: <strong>${cleanPayment}</strong> | তারিখ: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString('bn-BD') : ''}
        </div>
        <div style="border-top:1px solid #e2e8f0; padding-top:8px; margin-top:8px;">
          ${(order.items || []).map(it => `
            <div class="invoice-row">
              <span>${window.escapeHtml(it.name)} (${window.escapeHtml(it.size)}) × ${it.quantity}</span>
              <span>৳${(it.itemTotal || 0).toLocaleString('bn-BD')}</span>
            </div>
          `).join('')}
          <div class="invoice-row">
            <span>সাবটোটাল</span>
            <span>৳${(order.subtotal || 0).toLocaleString('bn-BD')}</span>
          </div>
          ${(order.discount || 0) > 0 ? `
            <div class="invoice-row" style="color:#059669; font-weight:600;">
              <span>ডিসকাউন্ট (${cleanCoupon})</span>
              <span>-৳${(order.discount || 0).toLocaleString('bn-BD')}</span>
            </div>
          ` : ''}
          <div class="invoice-row">
            <span>ডেলিভারি চার্জ</span>
            <span>৳${(order.deliveryFee || 0).toLocaleString('bn-BD')}</span>
          </div>
          <div class="invoice-row strong">
            <span>সর্বমোট পরিশোধযোগ্য (Total)</span>
            <span style="font-size:1.15rem; color:#0f172a;">৳${(order.total || 0).toLocaleString('bn-BD')}</span>
          </div>
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (window.showToast) {
      window.showToast('আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে!', 'success');
    }
  },

  closeSuccessModal() {
    const modal = document.getElementById('orderSuccessModal');
    const backdrop = document.getElementById('successBackdrop');
    if (modal) modal.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }
};

window.Checkout = Checkout;
