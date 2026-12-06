const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../backend/server');
const { resetData } = require('../backend/dataManager');

let server;
let baseUrl;
let adminToken = '';

before(async () => {
  resetData();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || '10594042' })
  });
  const loginData = await loginRes.json();
  adminToken = loginData.token;
});

after(async () => {
  resetData();
  await new Promise((resolve) => server.close(resolve));
});

// Helper for HTTP requests (public / unauthenticated)
async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
}

// Helper for authenticated admin HTTP requests
async function adminRequest(path, options = {}) {
  return request(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      ...(options.headers || {})
    }
  });
}

describe('Health Check API', () => {
  test('GET /api/health returns ok status', async () => {
    const res = await request('/api/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, 'ok');
  });
});

describe('Products API', () => {
  test('GET /api/products returns products list', async () => {
    const res = await request('/api/products');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(Array.isArray(res.data.data));
    assert.ok(res.data.data.length >= 10);
  });

  test('GET /api/products?category=jackets filters by category', async () => {
    const res = await request('/api/products?category=jackets');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.data.length > 0);
    res.data.data.forEach(p => {
      assert.strictEqual(p.category.toLowerCase(), 'jackets');
    });
  });

  test('GET /api/products?search=হুডি filters by search query', async () => {
    const res = await request('/api/products?search=' + encodeURIComponent('হুডি'));
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.data.length > 0);
  });

  test('GET /api/products?sort=featured sorts featured items first', async () => {
    const res = await request('/api/products?sort=featured');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.data.length > 0);
    assert.strictEqual(res.data.data[0].isFeatured, true);
  });

  test('GET /api/products/:id returns single product', async () => {
    const res = await request('/api/products/prod-1');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.id, 'prod-1');
  });

  test('GET /api/products/:id with invalid id returns 404', async () => {
    const res = await request('/api/products/non-existent-id');
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.data.success, false);
  });

  test('POST /api/products creates new product and validates input', async () => {
    // Missing name
    const failRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ price: 1500 })
    });
    assert.strictEqual(failRes.status, 400);

    // Valid product
    const createRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'টেস্ট উইন্টার জ্যাকেট',
        nameEn: 'Test Winter Jacket',
        category: 'jackets',
        price: 2500,
        salePrice: 2000,
        stock: 12,
        sizes: ['M', 'L'],
        colors: ['Black']
      })
    });
    assert.strictEqual(createRes.status, 201);
    assert.strictEqual(createRes.data.success, true);
    assert.strictEqual(createRes.data.data.name, 'টেস্ট উইন্টার জ্যাকেট');
    const createdId = createRes.data.data.id;

    // PUT /api/products/:id updates product
    const updateRes = await adminRequest(`/api/products/${createdId}`, {
      method: 'PUT',
      body: JSON.stringify({
        price: 2700,
        stock: 15
      })
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.data.data.price, 2700);
    assert.strictEqual(updateRes.data.data.stock, 15);

    // DELETE /api/products/:id
    const deleteRes = await adminRequest(`/api/products/${createdId}`, {
      method: 'DELETE'
    });
    assert.strictEqual(deleteRes.status, 200);
    assert.strictEqual(deleteRes.data.success, true);
  });

  test('POST /api/products validates price, salePrice and stock edge cases', async () => {
    // Negative price
    const negPrice = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Neg Price Product', price: -500 })
    });
    assert.strictEqual(negPrice.status, 400);

    // salePrice > price
    const highSalePrice = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Invalid Discount', price: 1000, salePrice: 1500 })
    });
    assert.strictEqual(highSalePrice.status, 400);

    // Negative stock
    const negStock = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Negative Stock', price: 1000, stock: -5 })
    });
    assert.strictEqual(negStock.status, 400);

    // Fractional stock (2.5)
    const fracStock = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Fractional Stock', price: 1000, stock: 2.5 })
    });
    assert.strictEqual(fracStock.status, 400);

    // Whitespace only name
    const spaceName = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: '   ', price: 1000 })
    });
    assert.strictEqual(spaceName.status, 400);
  });

  test('PUT /api/products/:id validates update inputs', async () => {
    // Attempting empty name
    const emptyNameRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({ name: '   ' })
    });
    assert.strictEqual(emptyNameRes.status, 400);

    // Attempting negative price
    const negPriceRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({ price: -100 })
    });
    assert.strictEqual(negPriceRes.status, 400);

    // Attempting negative stock
    const negStockRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({ stock: -10 })
    });
    assert.strictEqual(negStockRes.status, 400);

    // Attempting fractional stock
    const fracStockRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({ stock: 3.5 })
    });
    assert.strictEqual(fracStockRes.status, 400);

    // Attempting salePrice > existing product price without supplying price
    const p1 = await request('/api/products/prod-1');
    const existingPrice = p1.data.data.price;
    const excessiveSalePriceRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({ salePrice: existingPrice + 1000 })
    });
    assert.strictEqual(excessiveSalePriceRes.status, 400);
  });

  test('GET /api/products?minPrice=0 filters correctly without dropping 0', async () => {
    const res = await request('/api/products?minPrice=0&maxPrice=1500');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.data.length > 0);
    res.data.data.forEach(p => {
      const effPrice = p.salePrice || p.price;
      assert.ok(effPrice <= 1500);
    });
  });

  test('POST /api/products enforces strict safety rules: rejects female models and human faces', async () => {
    // Attempt female model image URL
    const femaleRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'নতুন জ্যাকেট',
        price: 2500,
        image: 'https://images.unsplash.com/photo-woman-modeling-winter-jacket.jpg'
      })
    });
    assert.strictEqual(femaleRes.status, 400);
    assert.ok(femaleRes.data.message.includes('নিষিদ্ধ'));

    // Attempt female keyword in Bengali
    const femaleBnRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'মহিলাদের স্টাইলিশ হুডি',
        price: 1800,
        image: 'assets/images/products/prod-2.jpg'
      })
    });
    assert.strictEqual(femaleBnRes.status, 400);

    // Attempt human face/portrait image URL
    const faceRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উইন্টার ওভারকোট',
        price: 3200,
        image: 'https://images.unsplash.com/photo-face-portrait-model.jpg'
      })
    });
    assert.strictEqual(faceRes.status, 400);
    assert.ok(faceRes.data.message.includes('নিষিদ্ধ'));

    // Attempt disallowed known stock photo ID with female model
    const stockIdRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'কোরিয়ান হুডি',
        price: 2100,
        image: 'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format'
      })
    });
    assert.strictEqual(stockIdRes.status, 400);

    // Attempt female model URL with underscore delimiters
    const underscoreUrlRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উইন্ডপ্রুফ জ্যাকেট',
        price: 2300,
        image: 'https://example.com/GIRL_pose_winter.jpg'
      })
    });
    assert.strictEqual(underscoreUrlRes.status, 400);

    // Attempt female keyword in English context (e.g. Womens plural)
    const womensEnRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উইন্টার ওভারকোট',
        nameEn: 'Womens Puffer Overcoat',
        price: 3400,
        image: 'assets/images/products/prod-1.jpg'
      })
    });
    assert.strictEqual(womensEnRes.status, 400);

    // Attempt female keyword in category
    const femaleCatRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'শীতের শাল',
        price: 1500,
        category: 'women-clothing',
        image: 'assets/images/products/prod-3.jpg'
      })
    });
    assert.strictEqual(femaleCatRes.status, 400);

    // Attempt female keyword in description
    const femaleDescRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'শীতের মাফলার',
        price: 800,
        description: 'মেয়েদের ব্যবহারের জন্য চমৎকার উলের মাফলার।',
        image: 'assets/images/products/prod-11.jpg'
      })
    });
    assert.strictEqual(femaleDescRes.status, 400);

    // Attempt face/portrait keywords in product name
    const faceNameRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Headshot Portrait Model Jacket',
        price: 2500,
        image: 'assets/images/products/prod-1.jpg'
      })
    });
    assert.strictEqual(faceNameRes.status, 400);
    assert.ok(faceNameRes.data.message.includes('নিষিদ্ধ'));

    // Attempt face/portrait keywords in Bengali description
    const faceDescRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উইন্টার জ্যাকেট',
        price: 2200,
        description: 'মডেলের মুখ ও মাথা পরিষ্কার দেখা যাচ্ছে।',
        image: 'assets/images/products/prod-1.jpg'
      })
    });
    assert.strictEqual(faceDescRes.status, 400);
    assert.ok(faceDescRes.data.message.includes('নিষিদ্ধ'));

    // Attempt female keyword in tags
    const femaleTagsRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উলের মাফলার',
        price: 900,
        tags: ['winter', 'women', 'warm'],
        image: 'assets/images/products/prod-11.jpg'
      })
    });
    assert.strictEqual(femaleTagsRes.status, 400);

    // Attempt face/head keyword in tags
    const faceTagsRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'উলের সোয়েটার',
        price: 1900,
        tags: ['winter', 'portrait', 'cozy'],
        image: 'assets/images/products/prod-4.jpg'
      })
    });
    assert.strictEqual(faceTagsRes.status, 400);

    // Valid headless clothing image succeeds
    const validRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'প্রিমিয়াম জ্যাকেট',
        nameEn: 'Premium Headless Jacket',
        price: 2800,
        image: 'assets/images/products/prod-1.jpg'
      })
    });
    assert.strictEqual(validRes.status, 201);
    assert.strictEqual(validRes.data.success, true);
    assert.strictEqual(validRes.data.data.image, 'assets/images/products/prod-1.jpg');
    if (validRes.data && validRes.data.data && validRes.data.data.id) {
      await adminRequest('/api/products/' + validRes.data.data.id, { method: 'DELETE' });
    }
  });

  test('PUT /api/products/:id rejects disallowed female and face images on update', async () => {
    const updateRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        image: 'https://images.unsplash.com/photo-girl-wearing-jacket.jpg'
      })
    });
    assert.strictEqual(updateRes.status, 400);
    assert.ok(updateRes.data.message.includes('নিষিদ্ধ'));

    // Attempt female keyword in nameEn on update
    const updateNameRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        nameEn: 'Ladies Winter Coat'
      })
    });
    assert.strictEqual(updateNameRes.status, 400);

    // Attempt face image with underscore on update
    const updateFaceRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        image: 'https://example.com/model_face_portrait.png'
      })
    });
    assert.strictEqual(updateFaceRes.status, 400);

    // Attempt female keyword in category on update
    const updateCatRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        category: 'women-jackets'
      })
    });
    assert.strictEqual(updateCatRes.status, 400);

    // Attempt face keyword in description on update
    const updateDescRes = await adminRequest('/api/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        description: 'সুন্দর মুখ সহ মডেলের ছবি।'
      })
    });
    assert.strictEqual(updateDescRes.status, 400);
  });

  test('GET /api/products confirms every product image complies with strict safety guidelines', async () => {
    const res = await request('/api/products');
    assert.strictEqual(res.status, 200);
    const { validateProductImageSafety } = require('../backend/dataManager');
    for (const prod of res.data.data) {
      const check = validateProductImageSafety(prod.image, prod);
      assert.strictEqual(check.valid, true, `Product ${prod.id} (${prod.name}) image failed safety check: ${check.error}`);
    }
  });

  test('POST/PUT /api/products accepts >100KB JSON payload and preserves 0 for rating and reviewsCount', async () => {
    const bigDesc = 'A'.repeat(150 * 1024);
    const createRes = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'টেস্ট জ্যাকেট',
        category: 'jackets',
        price: 1000,
        stock: 5,
        rating: 0,
        reviewsCount: 0,
        description: bigDesc,
        image: 'assets/images/himalayan-jacket.jpg'
      })
    });
    assert.strictEqual(createRes.status, 201);
    assert.strictEqual(createRes.data.data.rating, 0);
    assert.strictEqual(createRes.data.data.reviewsCount, 0);

    const updateRes = await adminRequest(`/api/products/${createRes.data.data.id}`, {
      method: 'PUT',
      body: JSON.stringify({ rating: 0, reviewsCount: 0 })
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.data.data.rating, 0);
    assert.strictEqual(updateRes.data.data.reviewsCount, 0);

    const delRes = await adminRequest(`/api/products/${createRes.data.data.id}`, { method: 'DELETE' });
    assert.strictEqual(delRes.status, 200);
  });
});

describe('Orders API', () => {
  test('GET /api/orders returns orders list', async () => {
    const res = await adminRequest('/api/orders');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(Array.isArray(res.data.data));
  });

  test('POST /api/orders successfully places order and deducts stock', async () => {
    // Check initial stock of prod-4
    const prodRes = await request('/api/products/prod-4');
    const initialStock = prodRes.data.data.stock;
    assert.ok(initialStock >= 2);

    const orderPayload = {
      customer: {
        name: 'রাকিবুল হাসান',
        phone: '01700000000',
        address: 'মিরপুর ১০, ঢাকা',
        district: 'ঢাকা (Dhaka)',
        notes: 'টেস্ট অর্ডার'
      },
      items: [
        {
          productId: 'prod-4',
          quantity: 2,
          size: 'L',
          color: 'Black'
        }
      ],
      couponCode: 'WINTER20',
      deliveryFee: 60,
      paymentMethod: 'Cash on Delivery'
    };

    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderPayload)
    });

    assert.strictEqual(orderRes.status, 201);
    assert.strictEqual(orderRes.data.success, true);
    assert.ok(orderRes.data.data.id.startsWith('ORD-'));
    assert.strictEqual(orderRes.data.data.discount > 0, true);

    // Check stock was decremented
    const prodAfter = await request('/api/products/prod-4');
    assert.strictEqual(prodAfter.data.data.stock, initialStock - 2);

    // Update order status
    const updateRes = await adminRequest(`/api/orders/${orderRes.data.data.id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.data.data.status, 'Confirmed');
  });

  test('POST /api/orders rejects invalid order (e.g. empty items or missing customer info)', async () => {
    // Missing items
    const invalidRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট' },
        items: []
      })
    });
    assert.strictEqual(invalidRes.status, 400);

    // Whitespace-only name
    const spaceNameRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: '   ', phone: '01712345678', address: 'ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1 }]
      })
    });
    assert.strictEqual(spaceNameRes.status, 400);

    // Whitespace-only address
    const spaceAddrRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '01712345678', address: '   ' },
        items: [{ productId: 'prod-1', quantity: 1 }]
      })
    });
    assert.strictEqual(spaceAddrRes.status, 400);

    // Invalid phone formats (10 digits, letters, invalid operator 012)
    const phoneShortRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '0171234567', address: 'মিরপুর ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1 }]
      })
    });
    assert.strictEqual(phoneShortRes.status, 400);

    const phoneInvalidOpRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '01212345678', address: 'মিরপুর ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1 }]
      })
    });
    assert.strictEqual(phoneInvalidOpRes.status, 400);

    // Fractional quantity (1.5) and zero quantity (0)
    const fracQtyRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '01712345678', address: 'মিরপুর ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1.5 }]
      })
    });
    assert.strictEqual(fracQtyRes.status, 400);

    const zeroQtyRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '01712345678', address: 'মিরপুর ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 0 }]
      })
    });
    assert.strictEqual(zeroQtyRes.status, 400);

    // Order exceeding available stock
    const excessQtyRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট গ্রাহক', phone: '01712345678', address: 'মিরপুর ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 99999 }]
      })
    });
    assert.strictEqual(excessQtyRes.status, 400);
  });

  test('POST /api/orders accepts phone with +88 prefix and invalid coupon gives 0 discount', async () => {
    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: {
          name: 'আন্তর্জাতিক কোড কাস্টমার',
          phone: '+88 01712-345678',
          address: 'গুলশান ২, ঢাকা',
          district: 'ঢাকা (Dhaka)'
        },
        items: [{ productId: 'prod-3', quantity: 1 }],
        couponCode: 'INVALID_CODE',
        paymentMethod: 'Cash on Delivery'
      })
    });
    assert.strictEqual(orderRes.status, 201);
    assert.strictEqual(orderRes.data.success, true);
    assert.strictEqual(orderRes.data.data.customer.phone, '01712345678');
    assert.strictEqual(orderRes.data.data.discount, 0);
    assert.strictEqual(orderRes.data.data.couponCode, '');
  });

  test('POST /api/orders accepts Bengali digits in phone number and normalizes', async () => {
    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: {
          name: 'তানভীর আহমেদ',
          phone: '০১৭১২৩৪৫৬৭৮',
          address: 'জিইসি, চট্টগ্রাম',
          district: 'চট্টগ্রাম (Chattogram)'
        },
        items: [{ productId: 'prod-3', quantity: 1 }],
        paymentMethod: 'bKash / Nagad'
      })
    });
    assert.strictEqual(orderRes.status, 201);
    assert.strictEqual(orderRes.data.success, true);
    assert.strictEqual(orderRes.data.data.customer.phone, '01712345678');
    assert.strictEqual(orderRes.data.data.deliveryFee, 120);
  });

  test('Order cancellation restores stock and reinstatement re-deducts stock', async () => {
    // Check initial stock of prod-2
    const pBefore = await request('/api/products/prod-2');
    const stock0 = pBefore.data.data.stock;

    // Place an order for 3 items
    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট কাস্টমার', phone: '01812345678', address: 'ঢাকা' },
        items: [{ productId: 'prod-2', quantity: 3 }]
      })
    });
    const orderId = orderRes.data.data.id;

    // Stock should be stock0 - 3
    const pAfterOrder = await request('/api/products/prod-2');
    assert.strictEqual(pAfterOrder.data.data.stock, stock0 - 3);

    // Cancel the order -> stock should be restored to stock0
    const cancelRes = await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Cancelled' })
    });
    assert.strictEqual(cancelRes.status, 200);

    const pAfterCancel = await request('/api/products/prod-2');
    assert.strictEqual(pAfterCancel.data.data.stock, stock0);

    // Reinstate the order to 'Confirmed' -> stock should be re-deducted to stock0 - 3
    const reinstateRes = await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(reinstateRes.status, 200);

    const pAfterReinstate = await request('/api/products/prod-2');
    assert.strictEqual(pAfterReinstate.data.data.stock, stock0 - 3);
  });

  test('Reinstating cancelled order performs atomic check: fails gracefully without partial deductions', async () => {
    // Create two products with known stock
    const p1 = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Atomic Item 1', price: 1000, stock: 5 })
    });
    const p2 = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Atomic Item 2', price: 1000, stock: 5 })
    });
    const id1 = p1.data.data.id;
    const id2 = p2.data.data.id;

    // Place order for 2 of id1 and 2 of id2
    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'Atomic Buyer', phone: '01712345678', address: 'Dhaka City' },
        items: [
          { productId: id1, quantity: 2 },
          { productId: id2, quantity: 2 }
        ]
      })
    });
    const orderId = orderRes.data.data.id;

    // Cancel order -> stocks restore to 5 and 5
    await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Cancelled' })
    });

    // Artificially deplete stock of id2 to 0
    await adminRequest(`/api/products/${id2}`, {
      method: 'PUT',
      body: JSON.stringify({ stock: 0 })
    });

    // Attempt to reinstate order -> should fail because id2 lacks stock
    const failReinstate = await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(failReinstate.status, 400);

    // Verify id1 stock is still 5 (was NOT partially deducted!)
    const checkP1 = await request(`/api/products/${id1}`);
    assert.strictEqual(checkP1.data.data.stock, 5);

    // Cleanup temporary products
    await adminRequest(`/api/products/${id1}`, { method: 'DELETE' });
    await adminRequest(`/api/products/${id2}`, { method: 'DELETE' });
  });

  test('Rapid concurrent orders on low stock item do not oversell', async () => {
    // Create temporary product with stock = 1
    const pCreate = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Race Test Jacket', price: 1500, stock: 1 })
    });
    const tempProdId = pCreate.data.data.id;

    // Send 10 concurrent requests
    const promises = [];
    for (let i = 0; i < 10; i++) {
      promises.push(
        request('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            customer: { name: `Concurrent Buyer ${i}`, phone: `0171111111${i}`, address: 'Dhaka' },
            items: [{ productId: tempProdId, quantity: 1 }]
          })
        })
      );
    }

    const results = await Promise.all(promises);
    const successes = results.filter(r => r.status === 201);
    const failures = results.filter(r => r.status === 400);

    assert.strictEqual(successes.length, 1);
    assert.strictEqual(failures.length, 9);

    const pFinal = await request(`/api/products/${tempProdId}`);
    assert.strictEqual(pFinal.data.data.stock, 0);

    // Clean up
    await adminRequest(`/api/products/${tempProdId}`, { method: 'DELETE' });
  });

  test('Reinstating cancelled order with duplicate items of same product aggregates stock requirement and prevents negative stock', async () => {
    // Create product with stock = 4
    const pCreate = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Multi Variant Stock Test', price: 1200, stock: 4 })
    });
    const pid = pCreate.data.data.id;

    // Place order for 2 of size M and 2 of size L (total = 4)
    const oRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'Multi Variant Buyer', phone: '01712345678', address: 'Dhaka' },
        items: [
          { productId: pid, quantity: 2, size: 'M' },
          { productId: pid, quantity: 2, size: 'L' }
        ]
      })
    });
    assert.strictEqual(oRes.status, 201);
    const orderId = oRes.data.data.id;

    // Verify stock is 0
    const pCheck0 = await request(`/api/products/${pid}`);
    assert.strictEqual(pCheck0.data.data.stock, 0);

    // Cancel order -> stock restored to 4
    await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Cancelled' })
    });
    const pCheckRestored = await request(`/api/products/${pid}`);
    assert.strictEqual(pCheckRestored.data.data.stock, 4);

    // Deplete stock to 3 (which is greater than single item qty 2, but LESS than total needed 4)
    await adminRequest(`/api/products/${pid}`, {
      method: 'PUT',
      body: JSON.stringify({ stock: 3 })
    });

    // Attempt reinstatement: MUST fail atomically with 400
    const failReinstate = await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(failReinstate.status, 400);

    // Stock MUST still be 3 (not -1!)
    const pFinal = await request(`/api/products/${pid}`);
    assert.strictEqual(pFinal.data.data.stock, 3);

    // Cleanup
    await adminRequest(`/api/products/${pid}`, { method: 'DELETE' });
  });

  test('Reinstating cancelled order containing discontinued/deleted product returns 400', async () => {
    const pCreate = await adminRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'To Be Deleted Jacket', price: 1000, stock: 2 })
    });
    const pid = pCreate.data.data.id;

    const oRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'Discontinued Item Buyer', phone: '01712345678', address: 'Dhaka' },
        items: [{ productId: pid, quantity: 2 }]
      })
    });
    assert.strictEqual(oRes.status, 201);
    const orderId = oRes.data.data.id;

    // Cancel order
    await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Cancelled' })
    });

    // Delete product from catalog
    await adminRequest(`/api/products/${pid}`, { method: 'DELETE' });

    // Attempt to reinstate order -> should fail because product no longer exists
    const failRes = await adminRequest(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(failRes.status, 400);
    assert.ok(failRes.data.message.includes('মুছে ফেলা হয়েছে'));
  });

  test('Delivery fee tampering prevention: client sending deliveryFee: 0 outside Dhaka is charged 120 BDT', async () => {
    const orderRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: {
          name: 'Tamper Attempt Buyer',
          phone: '01712345678',
          address: 'Zindabazar, Sylhet',
          district: 'সিলেট (Sylhet)'
        },
        items: [{ productId: 'prod-1', quantity: 1 }],
        deliveryFee: 0 // Tampered! Attempting free delivery outside Dhaka
      })
    });
    assert.strictEqual(orderRes.status, 201);
    assert.strictEqual(orderRes.data.data.deliveryFee, 120);
  });

  test('Malformed JSON payload in request returns 400 Bad Request instead of 500', async () => {
    const res = await request('/api/orders', {
      method: 'POST',
      body: '{"invalid: json'
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes('Invalid JSON'));
  });

  test('POST /api/orders whitelists paymentMethod and rejects invalid values with 400', async () => {
    const badMethod = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'পেমেন্ট টেস্ট', phone: '01712345678', address: 'ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1 }],
        paymentMethod: 'Crypto / Bitcoin'
      })
    });
    assert.strictEqual(badMethod.status, 400);
    assert.strictEqual(badMethod.data.success, false);
    assert.ok(badMethod.data.message.includes('পেমেন্ট মেথড'));
  });

  test('POST /api/products rejects unsafe image URLs and non-raster data URIs', async () => {
    const unsafeInputs = [
      'data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'javascript:alert(1)',
      '//evil.example.com/jacket.jpg',
      '../../etc/passwd'
    ];
    for (const img of unsafeInputs) {
      const res = await adminRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          name: 'নিরাপদ জ্যাকেট',
          price: 1500,
          image: img
        })
      });
      assert.strictEqual(res.status, 400, `Expected 400 for unsafe image: ${img}`);
    }
  });

  test('CORS allows trusted origins and rejects untrusted origins with 403', async () => {
    const allowedOrigin = 'https://winter-collection.jubair-assdi.workers.dev';
    const okRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: allowedOrigin }
    });
    assert.strictEqual(okRes.status, 200);
    assert.strictEqual(okRes.headers.get('access-control-allow-origin'), allowedOrigin);

    const localRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5000' }
    });
    assert.strictEqual(localRes.status, 200);
    assert.strictEqual(localRes.headers.get('access-control-allow-origin'), 'http://localhost:5000');

    const badRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.strictEqual(badRes.status, 403);
    assert.strictEqual(badRes.headers.get('access-control-allow-origin'), null);
  });

  test('POST /api/orders enforces rate limit (429) after 30 requests per minute', async () => {
    let hit429 = false;
    let retryAfter = null;
    for (let i = 0; i < 35; i++) {
      const res = await request('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: { name: 'Rate Test' }, items: [] })
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    const rawRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer: { name: 'Rate Test' }, items: [] })
    });
    retryAfter = rawRes.headers.get('retry-after');
    assert.strictEqual(hit429, true, 'Expected 429 Too Many Requests after exceeding rate limit');
    assert.strictEqual(rawRes.status, 429);
    assert.ok(retryAfter && Number(retryAfter) >= 1, 'Expected Retry-After header on 429');
  });
});

describe('Stats API', () => {
  test('GET /api/stats returns analytics metrics', async () => {
    const res = await adminRequest('/api/stats');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(res.data.data.totalRevenue >= 0);
    assert.ok(res.data.data.totalOrders >= 0);
    assert.ok(res.data.data.totalProducts >= 10);
  });

  test('Express 500 error responses do not leak internal error.message', async () => {
    const dataManager = require('../backend/dataManager');
    const origGetStats = dataManager.getStats;
    dataManager.getStats = () => {
      throw new Error('SENSITIVE_EXPRESS_INTERNAL_DB_PATH');
    };
    try {
      const res = await adminRequest('/api/stats');
      assert.strictEqual(res.status, 500);
      assert.strictEqual(res.data.success, false);
      assert.strictEqual(res.data.error, undefined);
      assert.ok(!JSON.stringify(res.data).includes('SENSITIVE_EXPRESS_INTERNAL_DB_PATH'));
    } finally {
      dataManager.getStats = origGetStats;
    }
  });
});

describe('Admin Authentication & Authorization (Express)', () => {
  test('Protected admin routes reject unauthenticated requests with 401', async () => {
    const protectedEndpoints = [
      { method: 'GET', path: '/api/admin/verify' },
      { method: 'GET', path: '/api/orders' },
      { method: 'GET', path: '/api/orders/ORD-NONEXISTENT' },
      { method: 'PUT', path: '/api/orders/ORD-NONEXISTENT/status', body: { status: 'Confirmed' } },
      { method: 'GET', path: '/api/stats' },
      { method: 'POST', path: '/api/products', body: { name: 'Unauthorized', price: 1000 } },
      { method: 'PUT', path: '/api/products/prod-1', body: { name: 'Unauthorized Update' } },
      { method: 'DELETE', path: '/api/products/prod-1' }
    ];

    for (const ep of protectedEndpoints) {
      const res = await request(ep.path, {
        method: ep.method,
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      assert.strictEqual(res.status, 401, `Expected 401 for unauthenticated ${ep.method} ${ep.path}`);
      assert.strictEqual(res.data.success, false);

      const badTokenRes = await request(ep.path, {
        method: ep.method,
        headers: { Authorization: 'Bearer invalid.tampered.token' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      assert.strictEqual(badTokenRes.status, 401, `Expected 401 for invalid token on ${ep.method} ${ep.path}`);
    }
  });

  test('POST /api/admin/login validates password, supports 10594042, and rejects wrong/empty passwords', async () => {
    const emptyRes = await request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: '' })
    });
    assert.strictEqual(emptyRes.status, 400);
    assert.strictEqual(emptyRes.data.success, false);

    const wrongRes = await request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: 'wrong-password-123' })
    });
    assert.strictEqual(wrongRes.status, 401);
    assert.strictEqual(wrongRes.data.success, false);

    const okRes = await request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: '10594042' })
    });
    assert.strictEqual(okRes.status, 200);
    assert.strictEqual(okRes.data.success, true);
    assert.ok(okRes.data.token && typeof okRes.data.token === 'string');

    const verifyRes = await request('/api/admin/verify', {
      headers: { Authorization: `Bearer ${okRes.data.token}` }
    });
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.authenticated, true);

    const logoutRes = await request('/api/admin/logout', { method: 'POST' });
    assert.strictEqual(logoutRes.status, 200);
    assert.strictEqual(logoutRes.data.success, true);
  });

  test('ADMIN_PASSWORD environment variable overrides default password and invalidates old tokens', async () => {
    const prevEnv = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD = 'custom-override-pass';
    try {
      const oldPassRes = await request('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: '10594042' })
      });
      assert.strictEqual(oldPassRes.status, 401);

      const oldTokenVerify = await adminRequest('/api/admin/verify');
      assert.strictEqual(oldTokenVerify.status, 401);

      const newPassRes = await request('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: 'custom-override-pass' })
      });
      assert.strictEqual(newPassRes.status, 200);
      assert.ok(newPassRes.data.token);
    } finally {
      if (prevEnv === undefined) delete process.env.ADMIN_PASSWORD;
      else process.env.ADMIN_PASSWORD = prevEnv;
    }
  });

  test('Expired admin token is rejected with 401 and login endpoint enforces rate limit (429)', async () => {
    const { createAdminToken, verifyAdminToken } = require('../backend/middleware/adminAuth');
    const expired = createAdminToken(-1000);
    assert.strictEqual(verifyAdminToken(expired.token), null);

    const verifyRes = await request('/api/admin/verify', {
      headers: { Authorization: `Bearer ${expired.token}` }
    });
    assert.strictEqual(verifyRes.status, 401);

    const statsRes = await request('/api/stats', {
      headers: { Authorization: `Bearer ${expired.token}` }
    });
    assert.strictEqual(statsRes.status, 401);

    let hit429 = false;
    for (let i = 0; i < 25; i++) {
      const r = await request('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: 'wrong' })
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.strictEqual(hit429, true, 'Express POST /api/admin/login must rate limit after 20 requests');
  });
});
