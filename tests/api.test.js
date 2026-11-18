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

// Helper for HTTP requests
async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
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
    const failRes = await request('/api/products', {
      method: 'POST',
      body: JSON.stringify({ price: 1500 })
    });
    assert.strictEqual(failRes.status, 400);

    // Valid product
    const createRes = await request('/api/products', {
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
    const updateRes = await request(`/api/products/${createdId}`, {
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
    const deleteRes = await request(`/api/products/${createdId}`, {
      method: 'DELETE'
    });
    assert.strictEqual(deleteRes.status, 200);
    assert.strictEqual(deleteRes.data.success, true);
  });
});

describe('Orders API', () => {
  test('GET /api/orders returns orders list', async () => {
    const res = await request('/api/orders');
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
    const updateRes = await request(`/api/orders/${orderRes.data.data.id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.data.data.status, 'Confirmed');
  });

  test('POST /api/orders rejects invalid order (e.g. empty items or missing customer info)', async () => {
    const invalidRes = await request('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: { name: 'টেস্ট' },
        items: []
      })
    });
    assert.strictEqual(invalidRes.status, 400);
  });
});

describe('Stats API', () => {
  test('GET /api/stats returns analytics metrics', async () => {
    const res = await request('/api/stats');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(res.data.data.totalRevenue >= 0);
    assert.ok(res.data.data.totalOrders >= 0);
    assert.ok(res.data.data.totalProducts >= 10);
  });
});
