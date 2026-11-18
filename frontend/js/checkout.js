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
      summaryContainer.innerHTML = summary.items.map(i => `
        <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:0.88rem;">
          <span>${i.name} (${i.size}, ${i.color}) × <strong>${i.quantity}</strong></span>
          <strong>৳${(i.price * i.quantity).toLocaleString('bn-BD')}</strong>
        </div>
      `).join('');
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
    const phone = phoneInput ? phoneInput.value.trim() : '';
    const address = addressInput ? addressInput.value.trim() : '';
    const district = districtInput ? districtInput.value.trim() : 'ঢাকা (Dhaka)';
    const notes = notesInput ? notesInput.value.trim() : '';

    // Validation
    if (!name) {
      if (window.showToast) window.showToast('দয়া করে আপনার পূর্ণ নাম লিখুন।', 'error');
      nameInput.focus();
      return;
    }

    if (!phone || !/^(?:\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) {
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
        phone,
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
        submitBtn.innerHTML = 'অর্ডার প্রসেস হচ্ছে... ⏳';
      }

      const response = await Api.createOrder(orderPayload);
      if (response.success && response.data) {
        // Clear cart
        Cart.clearCart();
        this.closeModal();

        // Reset form
        if (nameInput) nameInput.value = '';
        if (phoneInput) phoneInput.value = '';
        if (addressInput) addressInput.value = '';
        if (notesInput) notesInput.value = '';

        // Show Success Modal
        this.showSuccessModal(response.data);

        // Refresh products list in store to update stock displays
        if (window.App && window.App.loadProducts) {
          window.App.loadProducts();
        }
      }
    } catch (err) {
      if (window.showToast) {
        window.showToast(err.message || 'অর্ডার করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
      }
    } finally {
      this.isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'অর্ডার নিশ্চিত করুন (Confirm Order) ➔';
      }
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
      invoiceBox.innerHTML = `
        <div class="invoice-header">গ্রাহকের বিবরণ: ${order.customer.name} | ${order.customer.phone}</div>
        <div style="font-size:0.85rem; color:#475569; margin-bottom:12px;">
          ডেলিভারি ঠিকানা: ${order.customer.address}, ${order.customer.district}
        </div>
        <div style="font-size:0.85rem; color:#475569; margin-bottom:12px;">
          পেমেন্ট মাধ্যম: <strong>${order.paymentMethod}</strong> | তারিখ: ${new Date(order.createdAt).toLocaleDateString('bn-BD')}
        </div>
        <div style="border-top:1px solid #e2e8f0; padding-top:8px; margin-top:8px;">
          ${order.items.map(it => `
            <div class="invoice-row">
              <span>${it.name} (${it.size}) × ${it.quantity}</span>
              <span>৳${it.itemTotal.toLocaleString('bn-BD')}</span>
            </div>
          `).join('')}
          <div class="invoice-row">
            <span>সাবটোটাল</span>
            <span>৳${order.subtotal.toLocaleString('bn-BD')}</span>
          </div>
          ${order.discount > 0 ? `
            <div class="invoice-row" style="color:#059669; font-weight:600;">
              <span>ডিসকাউন্ট (${order.couponCode})</span>
              <span>-৳${order.discount.toLocaleString('bn-BD')}</span>
            </div>
          ` : ''}
          <div class="invoice-row">
            <span>ডেলিভারি চার্জ</span>
            <span>৳${order.deliveryFee.toLocaleString('bn-BD')}</span>
          </div>
          <div class="invoice-row strong">
            <span>সর্বমোট পরিশোধযোগ্য (Total)</span>
            <span style="font-size:1.15rem; color:#0f172a;">৳${order.total.toLocaleString('bn-BD')}</span>
          </div>
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (window.showToast) {
      window.showToast('🎉 আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে!', 'success');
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
