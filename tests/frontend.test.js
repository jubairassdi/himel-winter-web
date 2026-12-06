const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../backend/server');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('Frontend Delivery and Static Assets', () => {
  test('GET / serves index.html with storefront elements and relative hero image path', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('HIMEL'));
    assert.ok(text.includes('হিমেল শীতকালীন পোশাক'));
    assert.ok(text.includes('id="cartDrawer"'));
    assert.ok(text.includes('id="checkoutModal"'));
    assert.ok(text.includes('id="quickViewModal"'));
    assert.ok(text.includes('src="assets/images/himalayan-jacket.jpg"'), 'Hero image must use relative path without leading slash');
    assert.ok(!text.includes('src="/assets/images/himalayan-jacket.jpg"'), 'Hero image must not have leading slash which breaks file:/// protocol');
  });

  test('GET /admin.html serves admin dashboard', async () => {
    const res = await fetch(`${baseUrl}/admin.html`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('HIMEL'));
    assert.ok(text.includes('ম্যানেজমেন্ট প্যানেল'));
    assert.ok(text.includes('id="ordersTableBody"'));
    assert.ok(text.includes('id="productsTableBody"'));
  });

  test('GET /css/style.css serves css styles', async () => {
    const res = await fetch(`${baseUrl}/css/style.css`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('--primary'));
    assert.ok(text.includes('.product-card'));
  });

  test('GET /js/app.js serves main client script', async () => {
    const res = await fetch(`${baseUrl}/js/app.js`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('App ='));
    assert.ok(text.includes('quickAddToCart'));
  });

  test('GET /js/cart.js serves cart management script', async () => {
    const res = await fetch(`${baseUrl}/js/cart.js`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('Cart ='));
    assert.ok(text.includes('WINTER20'));
  });

  test('GET /js/checkout.js serves checkout script', async () => {
    const res = await fetch(`${baseUrl}/js/checkout.js`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('Checkout ='));
    assert.ok(text.includes('handleOrderSubmit'));
  });

  test('GET /js/api.js serves shared utils including escapeHtml, showToast and normalizeBanglaDigits', async () => {
    const res = await fetch(`${baseUrl}/js/api.js`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('escapeHtml'));
    assert.ok(text.includes('showToast'));
    assert.ok(text.includes('normalizeBanglaDigits'));
  });

  test('GET /css/cart.css and /css/admin.css serve @media print rules for invoice printing', async () => {
    const resCart = await fetch(`${baseUrl}/css/cart.css`);
    const cartText = await resCart.text();
    assert.ok(cartText.includes('@media print'));

    const resAdmin = await fetch(`${baseUrl}/css/admin.css`);
    const adminText = await resAdmin.text();
    assert.ok(adminText.includes('@media print'));
  });

  test('GET /assets/images/placeholder.svg serves SVG placeholder', async () => {
    const res = await fetch(`${baseUrl}/assets/images/placeholder.svg`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('<svg'));
  });

  test('GET /assets/images/himalayan-jacket.jpg, /frontend/assets/images/... and /images/... serve user product image with image/jpeg', async () => {
    // Direct assets mount
    const res1 = await fetch(`${baseUrl}/assets/images/himalayan-jacket.jpg`);
    assert.strictEqual(res1.status, 200);
    assert.ok(res1.headers.get('content-type').includes('image/jpeg'));
    const buf1 = Buffer.from(await res1.arrayBuffer());
    assert.ok(buf1.length > 30000, 'Image buffer must be ~33KB, not HTML');

    // /frontend mount (crucial bug fix: must not return HTML)
    const res2 = await fetch(`${baseUrl}/frontend/assets/images/himalayan-jacket.jpg`);
    assert.strictEqual(res2.status, 200);
    assert.ok(res2.headers.get('content-type').includes('image/jpeg'), 'Must be image/jpeg, NOT text/html');
    const buf2 = Buffer.from(await res2.arrayBuffer());
    assert.strictEqual(buf2.length, buf1.length);

    // /images direct mount
    const res3 = await fetch(`${baseUrl}/images/himalayan-jacket.jpg`);
    assert.strictEqual(res3.status, 200);
    assert.ok(res3.headers.get('content-type').includes('image/jpeg'));
  });

  test('Missing static assets return 404 and do NOT return index.html 200', async () => {
    const resJpg = await fetch(`${baseUrl}/assets/images/non-existent-image-12345.jpg`);
    assert.strictEqual(resJpg.status, 404);
    assert.ok(!resJpg.headers.get('content-type').includes('text/html'));

    const resCss = await fetch(`${baseUrl}/css/non-existent-styles.css`);
    assert.strictEqual(resCss.status, 404);
  });

  test('GET /api/products/prod-1 returns normalized relative image path', async () => {
    const res = await fetch(`${baseUrl}/api/products/prod-1`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.image, 'assets/images/himalayan-jacket.jpg');
  });

  test('All local asset paths in index.html resolve to existing files on disk relative to frontend directory', () => {
    const fs = require('fs');
    const path = require('path');
    const htmlPath = path.join(__dirname, '..', 'frontend', 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const frontendDir = path.join(__dirname, '..', 'frontend');

    const regex = /(?:src|href)=["']([^"'#?]+)["']/g;
    let match;
    const localRefs = [];
    while ((match = regex.exec(html)) !== null) {
      const url = match[1];
      if (!url.startsWith('http') && !url.startsWith('//') && !url.startsWith('data:')) {
        localRefs.push(url);
      }
    }

    assert.ok(localRefs.length > 0, 'Should find local references');
    for (const ref of localRefs) {
      assert.ok(!ref.startsWith('/'), `Local reference "${ref}" must NOT start with a leading slash to ensure file:/// protocol compatibility`);
      const fullPath = path.resolve(frontendDir, ref);
      assert.ok(fs.existsSync(fullPath), `Referenced file "${ref}" must exist at ${fullPath}`);
    }
  });

  test('Shared utils: escapeHtml, normalizeBanglaDigits and getEffectivePrice work correctly', async () => {
    const res = await fetch(`${baseUrl}/js/api.js`);
    const code = await res.text();
    const sandbox = { window: {} };
    const vm = require('vm');
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);

    // Test escapeHtml
    assert.strictEqual(sandbox.window.escapeHtml('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    assert.strictEqual(sandbox.window.escapeHtml("Women's Jacket"), "Women&#39;s Jacket");
    assert.strictEqual(sandbox.window.escapeHtml(null), "");
    assert.strictEqual(sandbox.window.escapeHtml(0), "0");

    // Test normalizeBanglaDigits
    assert.strictEqual(sandbox.window.normalizeBanglaDigits('০১৭১২৩৪৫৬৭৮'), '01712345678');
    assert.strictEqual(sandbox.window.normalizeBanglaDigits('২৫০০'), '2500');
    assert.strictEqual(sandbox.window.normalizeBanglaDigits(0), '0');

    // Test getEffectivePrice
    assert.strictEqual(sandbox.window.getEffectivePrice({ price: 2000, salePrice: 1500 }), 1500);
    assert.strictEqual(sandbox.window.getEffectivePrice({ price: 2000, salePrice: 2000 }), 2000);
    assert.strictEqual(sandbox.window.getEffectivePrice({ price: 2000, salePrice: 2500 }), 2000);
    assert.strictEqual(sandbox.window.getEffectivePrice({ price: 2000, salePrice: 0 }), 0);
    assert.strictEqual(sandbox.window.getEffectivePrice({ price: 0 }), 0);
    assert.strictEqual(sandbox.window.getEffectivePrice(null), 0);

    // Test resolveImagePath
    assert.strictEqual(sandbox.window.resolveImagePath('/assets/images/himalayan-jacket.jpg'), 'assets/images/himalayan-jacket.jpg');
    assert.strictEqual(sandbox.window.resolveImagePath('assets/images/himalayan-jacket.jpg'), 'assets/images/himalayan-jacket.jpg');
    assert.strictEqual(sandbox.window.resolveImagePath('/images/himalayan-jacket.jpg'), 'images/himalayan-jacket.jpg');
    assert.strictEqual(sandbox.window.resolveImagePath('https://images.unsplash.com/photo-1'), 'https://images.unsplash.com/photo-1');
    assert.strictEqual(sandbox.window.resolveImagePath('data:image/jpeg;base64,1234'), 'data:image/jpeg;base64,1234');
    assert.strictEqual(sandbox.window.resolveImagePath('data:image/svg+xml;base64,PHN2Zz4='), 'assets/images/placeholder.svg');
    assert.strictEqual(sandbox.window.resolveImagePath('data:text/html,<script>1</script>'), 'assets/images/placeholder.svg');
    assert.strictEqual(sandbox.window.resolveImagePath('javascript:alert(1)'), 'assets/images/placeholder.svg');
    assert.strictEqual(sandbox.window.isSafeImageSource('  javascript:alert(1)'), false);
    assert.strictEqual(sandbox.window.isSafeImageSource('  assets/images/evil.svg  '), false);
    assert.strictEqual(sandbox.window.resolveImagePath('assets/images/placeholder.svg'), 'assets/images/placeholder.svg');
    assert.strictEqual(sandbox.window.resolveImagePath(''), 'assets/images/placeholder.svg');
    assert.strictEqual(sandbox.window.resolveImagePath(null), 'assets/images/placeholder.svg');

    // Test HIMALAYAN_JACKET_DATA_URL and fallbackProducts
    assert.ok(typeof sandbox.window.HIMALAYAN_JACKET_DATA_URL === 'string');
    assert.ok(sandbox.window.HIMALAYAN_JACKET_DATA_URL.startsWith('data:image/jpeg;base64,'));
    assert.ok(sandbox.window.HIMALAYAN_JACKET_DATA_URL.length > 30000);
    assert.ok(Array.isArray(sandbox.window.fallbackProducts));
    assert.strictEqual(sandbox.window.fallbackProducts.length, 12);
  });

  test('Cart.updateQuantity accepts Bengali numerals without producing NaN', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const cartRes = await fetch(`${baseUrl}/js/cart.js`);
    const cartCode = await cartRes.text();

    const localStorageMock = {
      data: {},
      getItem(k) { return this.data[k] || null; },
      setItem(k, v) { this.data[k] = String(v); }
    };

    const sandbox = {
      window: {
        addEventListener: () => {},
        dispatchEvent: () => {}
      },
      CustomEvent: function(type, detail) { this.type = type; this.detail = detail; },
      localStorage: localStorageMock,
      document: {
        getElementById: () => null,
        querySelectorAll: () => [],
        body: { style: {} }
      }
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(apiCode, sandbox);
    vm.runInContext(cartCode, sandbox);

    // Add product to cart
    sandbox.window.Cart.addItem({ id: 'prod-1', name: 'Jacket', price: 1000, stock: 10 }, 1);
    assert.strictEqual(sandbox.window.Cart.getSummary().items[0].quantity, 1);

    // Update with Bengali numeral '২'
    sandbox.window.Cart.updateQuantity(sandbox.window.Cart.items[0].key, '২');
    const summary = sandbox.window.Cart.getSummary();
    assert.strictEqual(summary.items[0].quantity, 2);
    assert.strictEqual(summary.subtotal, 2000);
    assert.strictEqual(isNaN(summary.subtotal), false);
  });

  test('Api.getProducts properly appends minPrice=0 without dropping falsy 0', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();

    let capturedUrl = '';
    const sandbox = {
      window: {},
      fetch: async (url) => {
        capturedUrl = url;
        return { ok: true, json: async () => ({ success: true, data: [] }) };
      },
      URLSearchParams
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    vm.runInContext(apiCode, sandbox);

    await sandbox.window.Api.getProducts({ minPrice: 0, maxPrice: 1500 });
    assert.ok(capturedUrl.includes('minPrice=0'));
    assert.ok(capturedUrl.includes('maxPrice=1500'));
  });

  test('Routing fallbacks: unknown SPA route serves index.html, unknown API route returns 404 JSON', async () => {
    const spaRes = await fetch(`${baseUrl}/clothing/winter-jackets`);
    assert.strictEqual(spaRes.status, 200);
    const spaText = await spaRes.text();
    assert.ok(spaText.includes('HIMEL'));

    const apiRes = await fetch(`${baseUrl}/api/non-existent-endpoint`);
    assert.strictEqual(apiRes.status, 404);
    const apiJson = await apiRes.json();
    assert.strictEqual(apiJson.success, false);
    assert.ok(apiJson.message.includes('API রুটটি'));
  });

  test('All 12 product images exist locally on disk, are > 30KB, and serve with image/jpeg', async () => {
    const fs = require('fs');
    const path = require('path');

    for (let i = 1; i <= 12; i++) {
      const prodPath = path.join(__dirname, '..', 'assets', 'images', 'products', `prod-${i}.jpg`);
      const frontendProdPath = path.join(__dirname, '..', 'frontend', 'assets', 'images', 'products', `prod-${i}.jpg`);

      assert.ok(fs.existsSync(prodPath), `Product image ${prodPath} must exist on disk`);
      assert.ok(fs.existsSync(frontendProdPath), `Product image ${frontendProdPath} must exist on disk`);

      const size = fs.statSync(prodPath).size;
      assert.ok(size > 30000, `Image for prod-${i} must be > 30KB (actual: ${size})`);

      const res = await fetch(`${baseUrl}/assets/images/products/prod-${i}.jpg`);
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers.get('content-type').includes('image/jpeg'));
    }
  });

  test('Frontend image safety validation and fallback products strictly disallow female models and human faces', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const sandbox = { window: {} };
    const vm = require('vm');
    vm.createContext(sandbox);
    vm.runInContext(apiCode, sandbox);

    // validateImageSafety exists
    assert.strictEqual(typeof sandbox.window.validateImageSafety, 'function');

    // Test rejection of female model keywords and face keywords
    assert.strictEqual(sandbox.window.validateImageSafety('https://example.com/woman-jacket.jpg').valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('https://example.com/female-model.png').valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('https://example.com/GIRL_pose.jpg').valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('https://example.com/face-portrait.jpg').valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('https://example.com/model_face_headshot.jpg').valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('assets/images/products/prod-1.jpg', { nameEn: 'Womens Puffer' }).valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('assets/images/products/prod-1.jpg', { name: 'মহিলাদের হুডি' }).valid, false);
    assert.strictEqual(sandbox.window.validateImageSafety('assets/images/products/prod-2.jpg').valid, true);

    // Test fallbackProducts compliance
    assert.ok(Array.isArray(sandbox.window.fallbackProducts));
    assert.strictEqual(sandbox.window.fallbackProducts.length, 12);
    for (const prod of sandbox.window.fallbackProducts) {
      const check = sandbox.window.validateImageSafety(prod.image, prod);
      assert.strictEqual(check.valid, true, `Fallback product ${prod.id} failed safety: ${check.error}`);
    }
  });

  test('Admin dashboard form includes explicit image safety guidelines notice', async () => {
    const res = await fetch(`${baseUrl}/admin.html`);
    assert.strictEqual(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('ছবির নীতিমালা'));
    assert.ok(html.includes('মহিলা'));
    assert.ok(html.includes('href="https://fonts.gstatic.com" crossorigin'));
    assert.ok(html.includes('Admin.loadStats()'));
    assert.ok(html.includes('id="prodImageFile"'));
    assert.ok(html.includes('type="file"'));
    assert.ok(html.includes('id="prodImageDropzone"'));
    assert.ok(html.includes('type="hidden" id="prodImage"'));
    assert.ok(!html.includes('type="text" id="prodImage"'), 'Admin modal must not have a text URL input for product image');
  });

  test('Admin direct image upload validates, rejects empty/unsafe images, and submits uploaded data URL', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const adminRes = await fetch(`${baseUrl}/js/admin.js`);
    const adminCode = await adminRes.text();

    const elements = {
      prodName: { value: 'Winter Cap' },
      prodNameEn: { value: 'Winter Cap' },
      prodCategory: { value: 'thermal' },
      prodPrice: { value: '450' },
      prodSalePrice: { value: '' },
      prodStock: { value: '10' },
      prodSizes: { value: 'Free Size' },
      prodColors: { value: 'Black' },
      prodImage: { value: '' },
      prodImageFile: { value: '' },
      prodBadge: { value: '' },
      prodDesc: { value: 'Warm wool cap' },
      prodImageDropzone: { classList: { add: () => {}, remove: () => {} }, focus: () => {} },
      prodImagePlaceholder: { style: {} },
      prodImagePreviewWrap: { style: {} },
      prodImagePreview: { src: '' },
      prodImageFileInfo: { textContent: '' }
    };

    const toasts = [];
    let createdPayload = null;
    const sampleDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';

    class MockFileReader {
      readAsDataURL() {
        setTimeout(() => {
          if (this.onload) this.onload({ target: { result: sampleDataUrl } });
        }, 0);
      }
    }

    const sandbox = {
      window: {
        addEventListener: () => {},
        showToast: (msg, type) => toasts.push({ msg, type })
      },
      document: {
        readyState: 'loading',
        addEventListener: () => {},
        getElementById: (id) => elements[id] || null,
        querySelectorAll: () => [],
        body: { style: {} }
      },
      FileReader: MockFileReader,
      setTimeout,
      Api: {
        getOrders: async () => ({ data: [] }),
        getProducts: async () => ({ data: [] }),
        getStats: async () => ({ data: {} }),
        createProduct: async (payload) => { createdPayload = payload; return { success: true, data: payload }; }
      }
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(apiCode, sandbox);
    sandbox.window.showToast = (msg, type) => toasts.push({ msg, type });
    sandbox.window.Api.getOrders = async () => ({ data: [] });
    sandbox.window.Api.getProducts = async () => ({ data: [] });
    sandbox.window.Api.getStats = async () => ({ data: {} });
    sandbox.window.Api.createProduct = async (payload) => { createdPayload = payload; return { success: true, data: payload }; };
    vm.runInContext(adminCode, sandbox);

    // 1. Submitting without an uploaded image must fail and NOT submit
    await sandbox.window.Admin.handleProductFormSubmit({ preventDefault: () => {} });
    assert.strictEqual(createdPayload, null);
    assert.ok(toasts.some(t => t.type === 'error' && t.msg.includes('ছবি')));

    // 2. Non-image file must be rejected
    await sandbox.window.Admin.handleImageFileSelect({ name: 'doc.pdf', type: 'application/pdf', size: 1000 });
    assert.strictEqual(elements.prodImage.value, '');

    // 3. Disallowed female/face filename must be rejected
    await sandbox.window.Admin.handleImageFileSelect({ name: 'woman-jacket.jpg', type: 'image/jpeg', size: 1000 });
    assert.strictEqual(elements.prodImage.value, '');

    // 4a. Disallowed SVG upload must be rejected
    await sandbox.window.Admin.handleImageFileSelect({ name: 'winter-cap.svg', type: 'image/svg+xml', size: 2048 });
    assert.strictEqual(elements.prodImage.value, '');

    // 4b. Valid image file sets #prodImage to data URL and updates preview
    await sandbox.window.Admin.handleImageFileSelect({ name: 'winter-cap.jpg', type: 'image/jpeg', size: 2048 });
    assert.strictEqual(elements.prodImage.value, sampleDataUrl);
    assert.strictEqual(elements.prodImagePreview.src, sampleDataUrl);
    assert.strictEqual(elements.prodImagePreviewWrap.style.display, 'flex');
    assert.strictEqual(typeof elements.prodImagePreview.onerror, 'function');
    elements.prodImagePreview.onerror();
    assert.strictEqual(elements.prodImagePreview.src, 'assets/images/placeholder.svg');
    assert.strictEqual(elements.prodImagePreview.onerror, null);

    // 5. Submitting now sends the exact uploaded data URL to Api.createProduct
    await sandbox.window.Admin.handleProductFormSubmit({ preventDefault: () => {} });
    assert.ok(createdPayload !== null);
    assert.strictEqual(createdPayload.image, sampleDataUrl);

    // 6. Empty file.type with valid .webp extension + canvas downscaling path
    let canvasWidths = [];
    sandbox.Image = class MockImage {
      set src(val) {
        this.naturalWidth = 1600;
        this.naturalHeight = 1200;
        setTimeout(() => { if (this.onload) this.onload(); }, 0);
      }
    };
    sandbox.document.createElement = (tag) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({ fillStyle: '', fillRect: () => {}, drawImage: () => {} }),
          toDataURL: () => {
            canvasWidths.push(this.width || 800);
            return sampleDataUrl;
          }
        };
      }
      return {};
    };
    await sandbox.window.Admin.handleImageFileSelect({ name: 'winter-cap.webp', type: '', size: 4096 });
    assert.strictEqual(elements.prodImage.value, sampleDataUrl);
    assert.ok(canvasWidths.length >= 1, 'Canvas compression path should run for raster images');
  });

  test('Cart.saveState handles localStorage QuotaExceededError gracefully for data URL images', async () => {
    const cartRes = await fetch(`${baseUrl}/js/cart.js`);
    const cartCode = await cartRes.text();

    const stored = {};
    let throwFirst = true;
    const sandbox = {
      CustomEvent: function(name, opts) { this.name = name; this.detail = opts?.detail; },
      window: {
        dispatchEvent: () => {},
        CustomEvent: function(name, opts) { this.name = name; this.detail = opts?.detail; }
      },
      document: {
        readyState: 'loading',
        addEventListener: () => {},
        getElementById: () => null,
        querySelectorAll: () => []
      },
      localStorage: {
        getItem: (k) => stored[k] || null,
        setItem: (k, v) => {
          if (k === 'himel_winter_cart_items' && throwFirst) {
            throwFirst = false;
            const err = new Error('QuotaExceededError');
            err.name = 'QuotaExceededError';
            throw err;
          }
          stored[k] = v;
        }
      }
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(cartCode, sandbox);
    const CartObj = vm.runInContext('Cart', sandbox);

    CartObj.items = [{
      key: 'prod-1__M__Black',
      productId: 'prod-1',
      name: 'Cap',
      price: 500,
      image: 'data:image/jpeg;base64,/9j/4AAQ',
      size: 'M',
      color: 'Black',
      quantity: 1,
      stock: 5
    }];
    CartObj.saveState();

    const saved = JSON.parse(stored['himel_winter_cart_items']);
    assert.strictEqual(saved.length, 1);
    assert.strictEqual(saved[0].image, '', 'Data URL should be stripped in fallback storage when quota exceeded');
    assert.strictEqual(CartObj.items[0].image, 'data:image/jpeg;base64,/9j/4AAQ', 'In-memory image must remain intact');
  });

  test('Toast notifications: showToast adds .show class and cart.css defines @keyframes slideInUp', async () => {
    const cssRes = await fetch(`${baseUrl}/css/cart.css`);
    const cssText = await cssRes.text();
    assert.ok(cssText.includes('@keyframes slideInUp'));

    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const appended = [];
    const sandbox = {
      window: {},
      document: {
        getElementById: (id) => id === 'toastContainer' ? { appendChild: (el) => appended.push(el) } : null,
        createElement: () => ({ className: '', style: {}, textContent: '' })
      },
      setTimeout: () => {}
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    vm.runInContext(apiCode, sandbox);

    sandbox.window.showToast('টেস্ট বার্তা', 'success');
    assert.strictEqual(appended.length, 1);
    assert.ok(appended[0].className.includes('show'), 'Toast must include .show class so opacity is 1');
  });

  test('Api._fetchJson rejects HTML SPA fallback with isStaticFallback instead of JSON SyntaxError', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const sandbox = {
      window: {},
      fetch: async () => ({
        ok: true,
        headers: { get: () => 'text/html; charset=utf-8' },
        json: async () => { throw new SyntaxError('Unexpected token <'); }
      }),
      URLSearchParams
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    vm.runInContext(apiCode, sandbox);

    await assert.rejects(
      () => sandbox.window.Api.getProducts(),
      (err) => err.isStaticFallback === true && !(err instanceof SyntaxError)
    );
  });

  test('Cart.syncWithProducts updates stale price/stock and drops out-of-stock items; onerror uses dataset.productId', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const cartRes = await fetch(`${baseUrl}/js/cart.js`);
    const cartCode = await cartRes.text();

    assert.ok(!cartCode.includes("item.productId==='prod-1'"), 'Inline onerror must not reference out-of-scope item');
    assert.ok(cartCode.includes("this.dataset.productId==='prod-1'"));

    const localStorageMock = {
      data: {},
      getItem(k) { return this.data[k] || null; },
      setItem(k, v) { this.data[k] = String(v); }
    };
    const sandbox = {
      window: { addEventListener: () => {}, dispatchEvent: () => {} },
      CustomEvent: function(type, detail) { this.type = type; this.detail = detail; },
      localStorage: localStorageMock,
      document: { getElementById: () => null, querySelectorAll: () => [], body: { style: {} } }
    };
    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(apiCode, sandbox);
    vm.runInContext(cartCode, sandbox);

    sandbox.window.Cart.addItem({ id: 'prod-1', name: 'Old Jacket', price: 2000, stock: 5 }, 3);
    sandbox.window.Cart.addItem({ id: 'prod-2', name: 'Hoodie', price: 1200, stock: 2 }, 1);

    // Sync with updated catalog: prod-1 price dropped & stock reduced to 2, prod-2 out of stock
    sandbox.window.Cart.syncWithProducts([
      { id: 'prod-1', name: 'New Jacket', price: 2000, salePrice: 1500, stock: 2, image: 'assets/images/himalayan-jacket.jpg' },
      { id: 'prod-2', name: 'Hoodie', price: 1200, stock: 0, image: 'assets/images/products/prod-2.jpg' }
    ]);

    const summary = sandbox.window.Cart.getSummary();
    assert.strictEqual(summary.items.length, 1);
    assert.strictEqual(summary.items[0].productId, 'prod-1');
    assert.strictEqual(summary.items[0].price, 1500);
    assert.strictEqual(summary.items[0].quantity, 2);
  });

  test('Checkout.openModal syncs district dropdown to Cart.deliveryArea without overwriting dhaka to outside', async () => {
    const checkoutRes = await fetch(`${baseUrl}/js/checkout.js`);
    const checkoutCode = await checkoutRes.text();

    const districtEl = { value: 'অন্যান্য জেলা (Other District)' };
    let setAreaCalled = false;
    const sandbox = {
      window: {
        addEventListener: () => {},
        escapeHtml: (s) => String(s ?? ''),
        Cart: {
          deliveryArea: 'dhaka',
          getSummary: () => ({ items: [{ name: 'Jacket', size: 'L', color: 'Black', quantity: 1, price: 1000 }], discount: 0, deliveryArea: 'dhaka', deliveryFee: 60, total: 1060 }),
          setDeliveryArea: () => { setAreaCalled = true; }
        }
      },
      Cart: null,
      document: {
        getElementById: (id) => {
          if (id === 'custDistrict') return districtEl;
          return { classList: { add: () => {} }, style: {} };
        },
        querySelectorAll: () => [],
        addEventListener: () => {},
        body: { style: {} }
      }
    };
    sandbox.Cart = sandbox.window.Cart;
    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(checkoutCode, sandbox);

    sandbox.window.Checkout.openModal();
    assert.strictEqual(setAreaCalled, false, 'Must not overwrite Cart.deliveryArea');
    assert.strictEqual(districtEl.value, 'ঢাকা (Dhaka)');
  });

  test('CSS .badge-best-seller exists and index.html hero has no inline onerror', async () => {
    const cssRes = await fetch(`${baseUrl}/css/style.css`);
    const cssText = await cssRes.text();
    assert.ok(cssText.includes('.badge-best-seller'));

    const htmlRes = await fetch(`${baseUrl}/`);
    const htmlText = await htmlRes.text();
    assert.ok(!htmlText.includes("this.dataset.fb='1'"), 'Hero image must not have duplicate inline onerror');
  });

  test('Storefront and Admin image onerror fallbacks do not show himalayan-jacket for non-prod-1 products and _headers revalidates JS/CSS', async () => {
    const fs = require('fs');
    const path = require('path');
    const appJs = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'js', 'app.js'), 'utf8');
    const adminJs = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'js', 'admin.js'), 'utf8');
    const headersFile = fs.readFileSync(path.join(__dirname, '..', 'frontend', '_headers'), 'utf8');

    assert.ok(!appJs.includes("this.dataset.fallback='2';if(window.HIMALAYAN_JACKET_DATA_URL)"), 'app.js must guard HIMALAYAN_JACKET_DATA_URL fallback to prod-1/himalayan-jacket only');
    assert.ok(!adminJs.includes("this.dataset.fallback='2';if(window.HIMALAYAN_JACKET_DATA_URL)"), 'admin.js must guard HIMALAYAN_JACKET_DATA_URL fallback to prod-1/himalayan-jacket only');
    assert.ok(headersFile.includes('must-revalidate'), '_headers must revalidate /js/* and /css/* so stale JS is not served');
  });

  test('Admin panel has login screen, logout button, hidden dashboard by default, and never exposes password in frontend', async () => {
    const fs = require('fs');
    const path = require('path');
    const frontendDir = path.join(__dirname, '..', 'frontend');

    const filesToScan = [
      path.join(frontendDir, 'admin.html'),
      path.join(frontendDir, 'index.html'),
      path.join(frontendDir, 'js', 'admin.js'),
      path.join(frontendDir, 'js', 'api.js'),
      path.join(frontendDir, 'js', 'app.js'),
      path.join(frontendDir, 'js', 'cart.js'),
      path.join(frontendDir, 'js', 'checkout.js'),
      path.join(frontendDir, 'css', 'admin.css'),
      path.join(frontendDir, 'css', 'style.css')
    ];

    for (const f of filesToScan) {
      const content = fs.readFileSync(f, 'utf8');
      assert.ok(!content.includes('10594042'), `Frontend file ${path.basename(f)} must NEVER expose the admin password`);
    }

    const adminHtml = fs.readFileSync(path.join(frontendDir, 'admin.html'), 'utf8');
    assert.ok(adminHtml.includes('id="adminLoginScreen"'));
    assert.ok(adminHtml.includes('id="adminLoginForm"'));
    assert.ok(adminHtml.includes('id="adminPasswordInput"'));
    assert.ok(adminHtml.includes('id="btnAdminLogin"'));
    assert.ok(adminHtml.includes('id="btnAdminLogout"'));
    assert.ok(adminHtml.includes('id="adminDashboardWrap" style="display:none;"'));
  });

  test('Admin.init gates dashboard behind login, attaches Bearer token after login, and clears session on logout', async () => {
    const apiRes = await fetch(`${baseUrl}/js/api.js`);
    const apiCode = await apiRes.text();
    const adminRes = await fetch(`${baseUrl}/js/admin.js`);
    const adminCode = await adminRes.text();

    const elements = {
      adminLoginScreen: { style: { display: 'flex' } },
      adminDashboardWrap: { style: { display: 'none' } },
      adminLoginError: { style: { display: 'none' }, textContent: '' },
      adminPasswordInput: { value: '', type: 'password', focus: () => {} },
      btnAdminLogin: { disabled: false },
      ordersTableBody: { innerHTML: '' },
      productsTableBody: { innerHTML: '' }
    };

    const storageMap = new Map();
    const fetchCalls = [];
    const mockFetch = async (url, opts = {}) => {
      fetchCalls.push({ url, opts });
      if (url === '/api/admin/login') {
        const body = JSON.parse(opts.body || '{}');
        if (body.password === '10594042') {
          return {
            ok: true,
            status: 200,
            headers: { get: () => 'application/json' },
            json: async () => ({ success: true, token: 'mock.jwt.token' })
          };
        }
        return {
          ok: false,
          status: 401,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: false, message: 'ভুল পাসওয়ার্ড।' })
        };
      }
      if (url === '/api/admin/logout') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true })
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ success: true, data: url.includes('stats') ? {} : [] })
      };
    };

    const sandbox = {
      window: {
        addEventListener: () => {},
        showToast: () => {},
        location: { protocol: 'http:' }
      },
      document: {
        readyState: 'loading',
        addEventListener: () => {},
        getElementById: (id) => elements[id] || null,
        querySelectorAll: () => [],
        body: { style: {} }
      },
      sessionStorage: {
        getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
        setItem: (k, v) => storageMap.set(k, String(v)),
        removeItem: (k) => storageMap.delete(k)
      },
      fetch: mockFetch,
      setTimeout
    };

    const vm = require('vm');
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(apiCode, sandbox);
    sandbox.window.showToast = () => {};
    vm.runInContext(adminCode, sandbox);

    // 1. Init without token shows login screen and does not fetch orders/stats
    await sandbox.window.Admin.init();
    assert.strictEqual(sandbox.window.Admin.isAuthenticated, false);
    assert.strictEqual(elements.adminLoginScreen.style.display, 'flex');
    assert.strictEqual(elements.adminDashboardWrap.style.display, 'none');
    assert.strictEqual(fetchCalls.length, 0);

    // 2. Wrong password keeps login screen and shows error
    elements.adminPasswordInput.value = 'wrongpass';
    await sandbox.window.Admin.handleLoginSubmit({ preventDefault: () => {} });
    assert.strictEqual(sandbox.window.Admin.isAuthenticated, false);
    assert.strictEqual(elements.adminLoginError.style.display, 'block');
    assert.ok(elements.adminLoginError.textContent.includes('ভুল পাসওয়ার্ড'));

    // 3. Valid password logs in, shows dashboard, and sends Bearer token on admin calls
    elements.adminPasswordInput.value = '10594042';
    await sandbox.window.Admin.handleLoginSubmit({ preventDefault: () => {} });
    assert.strictEqual(sandbox.window.Admin.isAuthenticated, true);
    assert.strictEqual(elements.adminLoginScreen.style.display, 'none');
    assert.strictEqual(elements.adminDashboardWrap.style.display, 'block');
    assert.strictEqual(storageMap.get('himel_admin_token'), 'mock.jwt.token');

    const ordersCall = fetchCalls.find(c => c.url === '/api/orders');
    const statsCall = fetchCalls.find(c => c.url === '/api/stats');
    assert.ok(ordersCall && ordersCall.opts.headers.Authorization === 'Bearer mock.jwt.token');
    assert.ok(statsCall && statsCall.opts.headers.Authorization === 'Bearer mock.jwt.token');

    // 4. Logout clears token and returns to login screen
    await sandbox.window.Admin.logout();
    assert.strictEqual(sandbox.window.Admin.isAuthenticated, false);
    assert.strictEqual(storageMap.has('himel_admin_token'), false);
    assert.strictEqual(elements.adminLoginScreen.style.display, 'flex');
    assert.strictEqual(elements.adminDashboardWrap.style.display, 'none');

    // 5. 401 on /api/orders during loadDashboardData logs out and aborts subsequent loads
    sandbox.window.Api.setAdminToken('expired.token');
    sandbox.window.Admin.showDashboard();
    const before401Count = fetchCalls.length;
    const origMockFetch = sandbox.fetch;
    sandbox.fetch = async (url, opts) => {
      fetchCalls.push({ url, opts });
      if (url === '/api/orders') {
        return {
          ok: false,
          status: 401,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: false, message: 'Session expired' })
        };
      }
      return origMockFetch(url, opts);
    };
    await sandbox.window.Admin.loadDashboardData();
    const after401Calls = fetchCalls.slice(before401Count).map(c => c.url);
    assert.deepStrictEqual(after401Calls, ['/api/orders'], 'Must stop loadDashboardData immediately after 401');
    assert.strictEqual(sandbox.window.Admin.isAuthenticated, false);
    assert.strictEqual(storageMap.has('himel_admin_token'), false);
    assert.strictEqual(elements.adminLoginScreen.style.display, 'flex');
  });

  test('Admin login UI has styled card classes, cache-busted relative assets, no emojis, and /admin/ redirects to /admin', async () => {
    const fs = require('fs');
    const path = require('path');
    const adminHtml = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'admin.html'), 'utf8');
    const adminCss = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'css', 'admin.css'), 'utf8');

    assert.ok(adminHtml.includes('href="css/style.css?v=2"'));
    assert.ok(adminHtml.includes('href="css/cart.css?v=2"'));
    assert.ok(adminHtml.includes('href="css/admin.css?v=2"'));
    assert.ok(adminHtml.includes('src="js/api.js?v=2"'));
    assert.ok(adminHtml.includes('src="js/admin.js?v=2"'));

    assert.ok(adminCss.includes('.admin-login-screen'));
    assert.ok(adminCss.includes('.admin-login-card'));
    assert.ok(adminCss.includes('.admin-login-accent'));
    assert.ok(adminCss.includes('.admin-password-input'));
    assert.ok(adminCss.includes('.btn-admin-login'));
    assert.ok(adminCss.includes('.admin-login-back-link'));

    const loginSection = adminHtml.slice(
      adminHtml.indexOf('id="adminLoginScreen"'),
      adminHtml.indexOf('</section>')
    );
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(loginSection), 'Admin login screen must not contain decorative emojis');

    const slashRes = await fetch(`${baseUrl}/admin/?tab=orders`, { redirect: 'manual' });
    assert.strictEqual(slashRes.status, 302);
    assert.strictEqual(slashRes.headers.get('location'), '/admin?tab=orders');

    const adminRes = await fetch(`${baseUrl}/admin`);
    assert.strictEqual(adminRes.status, 200);
  });

  test('Admin.showLoginScreen resets password input type to password after visibility toggle', async () => {
    const adminRes = await fetch(`${baseUrl}/js/admin.js`);
    const adminCode = await adminRes.text();
    const vm = require('vm');
    const attrs = {};
    const passwordInput = { type: 'text', value: 'secret', focus: () => {}, addEventListener: () => {} };
    const toggleBtn = { setAttribute: (k, v) => { attrs[k] = v; }, addEventListener: () => {} };
    const toggleIcon = { innerHTML: 'eye-off' };
    const sandbox = {
      window: {},
      document: {
        addEventListener: () => {},
        getElementById: (id) => {
          if (id === 'adminPasswordInput') return passwordInput;
          if (id === 'btnTogglePassword') return toggleBtn;
          if (id === 'togglePasswordIcon') return toggleIcon;
          return null;
        }
      },
      Api: {}
    };
    vm.createContext(sandbox);
    sandbox.window.window = sandbox.window;
    vm.runInContext(adminCode, sandbox);
    sandbox.window.Admin.showLoginScreen();

    assert.strictEqual(passwordInput.type, 'password');
    assert.strictEqual(passwordInput.value, '');
    assert.strictEqual(attrs['aria-pressed'], 'false');
    assert.ok(toggleIcon.innerHTML.includes('circle cx="12" cy="12" r="3"'));
  });
});
