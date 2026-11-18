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
  test('GET / serves index.html with storefront elements', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('HIMEL'));
    assert.ok(text.includes('হিমেল শীতকালীন পোশাক'));
    assert.ok(text.includes('id="cartDrawer"'));
    assert.ok(text.includes('id="checkoutModal"'));
    assert.ok(text.includes('id="quickViewModal"'));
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

  test('GET /assets/images/placeholder.svg serves SVG placeholder', async () => {
    const res = await fetch(`${baseUrl}/assets/images/placeholder.svg`);
    assert.strictEqual(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('<svg'));
  });
});
