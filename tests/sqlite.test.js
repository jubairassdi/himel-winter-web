const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');

const testDbPath = path.join(os.tmpdir(), `himel-sqlite-test-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = testDbPath;

const { db, DB_PATH } = require('../backend/db');
const dataManager = require('../backend/dataManager');

function createD1Adapter(sqliteDb) {
  function makeStatement(sql, params = []) {
    return {
      bind(...args) {
        return makeStatement(sql, args);
      },
      async all() {
        const rows = sqliteDb.prepare(sql).all(...params);
        return { results: rows, success: true };
      },
      async first() {
        const row = sqliteDb.prepare(sql).get(...params);
        return row || null;
      },
      async run() {
        const info = sqliteDb.prepare(sql).run(...params);
        return {
          success: true,
          meta: {
            changes: info.changes,
            last_row_id: info.lastInsertRowid
          }
        };
      },
      _sql: sql,
      _params: params
    };
  }

  return {
    prepare(sql) {
      return makeStatement(sql, []);
    },
    async batch(statements) {
      sqliteDb.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const stmt of statements) {
          const info = sqliteDb.prepare(stmt._sql).run(...stmt._params);
          results.push({
            success: true,
            meta: { changes: info.changes, last_row_id: info.lastInsertRowid }
          });
        }
        sqliteDb.exec('COMMIT');
        return results;
      } catch (err) {
        try {
          sqliteDb.exec('ROLLBACK');
        } catch (_) {}
        throw err;
      }
    }
  };
}

describe('SQLite Database Layer', () => {
  before(() => {
    dataManager.resetData();
  });

  after(() => {
    try {
      db.close();
    } catch (_) {}
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        if (fs.existsSync(testDbPath + suffix)) fs.unlinkSync(testDbPath + suffix);
      } catch (_) {}
    }
  });

  test('SQLite database file exists, uses WAL mode, and has foreign keys enabled', () => {
    assert.ok(fs.existsSync(DB_PATH), 'SQLite database file should exist on disk');
    const journal = db.prepare('PRAGMA journal_mode').get();
    assert.strictEqual(journal.journal_mode.toLowerCase(), 'wal');
    const fk = db.prepare('PRAGMA foreign_keys').get();
    assert.strictEqual(fk.foreign_keys, 1);
  });

  test('schema.sql and seed.sql initialize a fresh SQLite database cleanly', () => {
    const memDb = new DatabaseSync(':memory:');
    memDb.exec('PRAGMA foreign_keys = ON;');
    const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'backend', 'schema.sql'), 'utf8');
    const seedSql = fs.readFileSync(path.join(__dirname, '..', 'backend', 'seed.sql'), 'utf8');
    memDb.exec(schemaSql);
    memDb.exec(seedSql);

    const prodCount = memDb.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
    const orderCount = memDb.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
    const itemCount = memDb.prepare('SELECT COUNT(*) AS cnt FROM order_items').get().cnt;

    assert.strictEqual(prodCount, 12);
    assert.strictEqual(orderCount, 3);
    assert.ok(itemCount >= 4);
    memDb.close();
  });

  test('createOrder rolls back transaction atomically when second item lacks stock', () => {
    const p1Before = dataManager.getProductById('prod-1');
    const p5Before = dataManager.getProductById('prod-5');

    assert.throws(() => {
      dataManager.createOrder({
        customer: {
          name: 'রোলব্যাক টেস্ট',
          phone: '01712345678',
          address: 'মিরপুর, ঢাকা',
          district: 'ঢাকা (Dhaka)'
        },
        items: [
          { productId: 'prod-1', quantity: 1 },
          { productId: 'prod-5', quantity: 9999 }
        ]
      });
    }, /পর্যাপ্ত স্টক নেই/);

    const p1After = dataManager.getProductById('prod-1');
    const p5After = dataManager.getProductById('prod-5');
    assert.strictEqual(p1After.stock, p1Before.stock, 'First item stock must not be modified on rollback');
    assert.strictEqual(p5After.stock, p5Before.stock);
  });

  test('order_items respects ON DELETE CASCADE foreign key', () => {
    const order = dataManager.createOrder({
      customer: {
        name: 'ক্যাসকেড টেস্ট',
        phone: '01812345678',
        address: 'ধানমন্ডি, ঢাকা',
        district: 'ঢাকা (Dhaka)'
      },
      items: [{ productId: 'prod-2', quantity: 1 }]
    });

    const beforeItems = db.prepare('SELECT COUNT(*) AS cnt FROM order_items WHERE orderId = ?').get(order.id).cnt;
    assert.strictEqual(beforeItems, 1);

    db.prepare('DELETE FROM orders WHERE id = ?').run(order.id);
    const afterItems = db.prepare('SELECT COUNT(*) AS cnt FROM order_items WHERE orderId = ?').get(order.id).cnt;
    assert.strictEqual(afterItems, 0);

    dataManager.resetData();
  });

  test('createOrder rejects null/malformed item cleanly', () => {
    assert.throws(() => {
      dataManager.createOrder({
        customer: { name: 'টেস্ট', phone: '01712345678', address: 'ঢাকা' },
        items: [null]
      });
    }, /productId/);
  });
});

describe('Cloudflare Worker D1 (SQLite) Handler', () => {
  let worker;
  let memDb;
  let env;

  before(async () => {
    const workerUrl = pathToFileURL(path.join(__dirname, '..', 'worker', 'index.js')).href;
    worker = (await import(workerUrl)).default;

    memDb = new DatabaseSync(':memory:');
    memDb.exec('PRAGMA foreign_keys = ON;');
    memDb.exec(fs.readFileSync(path.join(__dirname, '..', 'backend', 'schema.sql'), 'utf8'));
    memDb.exec(fs.readFileSync(path.join(__dirname, '..', 'backend', 'seed.sql'), 'utf8'));

    env = {
      DB: createD1Adapter(memDb),
      ASSETS: {
        async fetch(req) {
          const url = new URL(req.url);
          if (url.pathname === '/' || url.pathname === '/index.html') {
            return new Response('<html>HIMEL</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
          }
          if (url.pathname === '/admin.html') {
            return new Response('<html>ADMIN</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
          }
          return new Response('Not Found', { status: 404 });
        }
      }
    };
  });

  let adminToken = '';

  async function getAdminToken(targetEnv = env, password = '10594042') {
    const res = await worker.fetch(new Request('https://example.workers.dev/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    }), targetEnv);
    const data = await res.json();
    return { status: res.status, data };
  }

  before(async () => {
    const login = await getAdminToken(env, '10594042');
    assert.strictEqual(login.status, 200);
    adminToken = login.data.token;
  });

  after(() => {
    memDb.close();
  });

  test('Worker GET /api/health returns ok with cloudflare-d1', async () => {
    const res = await worker.fetch(new Request('https://example.workers.dev/api/health'), env);
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, 'ok');
    assert.strictEqual(body.database, 'cloudflare-d1');
  });

  test('Worker /api/products CRUD and image safety enforcement work against D1 SQLite', async () => {
    const listRes = await worker.fetch(new Request('https://example.workers.dev/api/products?category=jackets'), env);
    assert.strictEqual(listRes.status, 200);
    const listBody = await listRes.json();
    assert.ok(listBody.data.length >= 3);

    // Reject female model image
    const badRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Test', price: 1000, image: 'https://example.com/woman-coat.jpg' })
    }), env);
    assert.strictEqual(badRes.status, 400);

    // Create valid product
    const createRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'ডি১ টেস্ট জ্যাকেট',
        category: 'jackets',
        price: 2000,
        salePrice: 1500,
        stock: 10,
        image: 'assets/images/products/prod-1.jpg'
      })
    }), env);
    assert.strictEqual(createRes.status, 201);
    const created = await createRes.json();
    const id = created.data.id;

    // Delete created product
    const delRes = await worker.fetch(new Request(`https://example.workers.dev/api/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    }), env);
    assert.strictEqual(delRes.status, 200);

    // Empty image must fall back to placeholder.svg, NOT himalayan-jacket.jpg
    const emptyImgRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'CAP No Image', category: 'thermal', price: 800, stock: 5, image: '' })
    }), env);
    assert.strictEqual(emptyImgRes.status, 201);
    const emptyImgProd = await emptyImgRes.json();
    assert.strictEqual(emptyImgProd.data.image, 'assets/images/placeholder.svg');
    await worker.fetch(new Request(`https://example.workers.dev/api/products/${emptyImgProd.data.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    }), env);

    // Uploaded data:image/jpeg;base64,... must be preserved verbatim
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';
    const dataImgRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'CAP Uploaded', category: 'thermal', price: 800, stock: 5, image: dataUrl })
    }), env);
    assert.strictEqual(dataImgRes.status, 201);
    const dataImgProd = await dataImgRes.json();
    assert.strictEqual(dataImgProd.data.image, dataUrl);
    const fetchedDataImg = await (await worker.fetch(new Request(`https://example.workers.dev/api/products/${dataImgProd.data.id}`), env)).json();
    assert.strictEqual(fetchedDataImg.data.image, dataUrl);
    await worker.fetch(new Request(`https://example.workers.dev/api/products/${dataImgProd.data.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    }), env);
  });

  test('Worker POST /api/orders, PUT /api/orders/:id/status, and GET /api/stats work atomically', async () => {
    const prodBefore = await (await worker.fetch(new Request('https://example.workers.dev/api/products/prod-1'), env)).json();
    const initialStock = prodBefore.data.stock;

    const orderRes = await worker.fetch(new Request('https://example.workers.dev/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: 'ডি১ ক্রেতা', phone: '০১৭১২৩৪৫৬৭৮', address: 'উত্তরা, ঢাকা', district: 'ঢাকা (Dhaka)' },
        items: [{ productId: 'prod-1', quantity: 2 }],
        couponCode: 'WINTER10'
      })
    }), env);
    assert.strictEqual(orderRes.status, 201);
    const orderBody = await orderRes.json();
    assert.strictEqual(orderBody.data.customer.phone, '01712345678');
    assert.strictEqual(orderBody.data.deliveryFee, 60);

    const prodAfter = await (await worker.fetch(new Request('https://example.workers.dev/api/products/prod-1'), env)).json();
    assert.strictEqual(prodAfter.data.stock, initialStock - 2);

    // Cancel order -> restores stock
    const cancelRes = await worker.fetch(new Request(`https://example.workers.dev/api/orders/${orderBody.data.id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Cancelled' })
    }), env);
    assert.strictEqual(cancelRes.status, 200);

    const prodRestored = await (await worker.fetch(new Request('https://example.workers.dev/api/products/prod-1'), env)).json();
    assert.strictEqual(prodRestored.data.stock, initialStock);

    // Stats endpoint
    const statsRes = await worker.fetch(new Request('https://example.workers.dev/api/stats', {
      headers: { Authorization: `Bearer ${adminToken}` }
    }), env);
    assert.strictEqual(statsRes.status, 200);
    const statsBody = await statsRes.json();
    assert.strictEqual(statsBody.data.totalProducts, 12);
  });

  test('Worker serves SPA index.html for unknown non-API routes, admin.html for /admin, and 404 for unknown API routes', async () => {
    const spaRes = await worker.fetch(new Request('https://example.workers.dev/winter-jackets'), env);
    assert.strictEqual(spaRes.status, 200);
    assert.strictEqual(await spaRes.text(), '<html>HIMEL</html>');

    const adminRes = await worker.fetch(new Request('https://example.workers.dev/admin'), env);
    assert.strictEqual(adminRes.status, 200);
    assert.strictEqual(await adminRes.text(), '<html>ADMIN</html>');

    const adminSlashRes = await worker.fetch(new Request('https://example.workers.dev/admin/?tab=orders'), env);
    assert.strictEqual(adminSlashRes.status, 307);
    assert.strictEqual(adminSlashRes.headers.get('location'), 'https://example.workers.dev/admin?tab=orders');

    const api404 = await worker.fetch(new Request('https://example.workers.dev/api/does-not-exist'), env);
    assert.strictEqual(api404.status, 404);
  });

  test('Worker POST /api/orders rolls back atomically on concurrent stock exhaustion and rejects malformed items with 400', async () => {
    const badItemRes = await worker.fetch(new Request('https://example.workers.dev/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: 'টেস্ট', phone: '01712345678', address: 'ঢাকা' },
        items: [null]
      })
    }), env);
    assert.strictEqual(badItemRes.status, 400);

    // Create a low-stock product (stock = 1)
    const createRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'লিমিটেড জ্যাকেট', price: 1000, stock: 1 })
    }), env);
    assert.strictEqual(createRes.status, 201);
    const lowStockId = (await createRes.json()).data.id;

    const ordersBefore = memDb.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;

    // Fire two concurrent orders for 1 unit each -> only one may succeed
    const makeOrderReq = (idx) => worker.fetch(new Request('https://example.workers.dev/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: { name: `ক্রেতা ${idx}`, phone: '01712345678', address: 'ঢাকা', district: 'ঢাকা (Dhaka)' },
        items: [{ productId: lowStockId, quantity: 1 }]
      })
    }), env);

    const [r1, r2] = await Promise.all([makeOrderReq(1), makeOrderReq(2)]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepStrictEqual(statuses, [201, 400]);

    const finalProd = memDb.prepare('SELECT stock FROM products WHERE id = ?').get(lowStockId);
    assert.strictEqual(finalProd.stock, 0);

    const ordersAfter = memDb.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
    assert.strictEqual(ordersAfter, ordersBefore + 1);
  });

  test('Worker enforces strict image MIME/URL validation, paymentMethod whitelist, CORS, non-leaking 500s, and order rate limit', async () => {
    // 1. Unsafe image URLs / data URIs rejected with 400
    for (const badImg of ['data:text/html,<script>1</script>', 'data:image/svg+xml;base64,PHN2Zz4=', 'javascript:alert(1)']) {
      const badImgRes = await worker.fetch(new Request('https://example.workers.dev/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ name: 'Safe Jacket', price: 1200, image: badImg })
      }), env);
      assert.strictEqual(badImgRes.status, 400, `Worker must reject ${badImg}`);
    }

    // 2. Invalid paymentMethod rejected with 400
    const badPayRes = await worker.fetch(new Request('https://example.workers.dev/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.10' },
      body: JSON.stringify({
        customer: { name: 'পেমেন্ট টেস্ট', phone: '01712345678', address: 'ঢাকা' },
        items: [{ productId: 'prod-1', quantity: 1 }],
        paymentMethod: 'FakePay'
      })
    }), env);
    assert.strictEqual(badPayRes.status, 400);

    // 3. CORS allows production & localhost, rejects untrusted origin with 403
    const okCors = await worker.fetch(new Request('https://example.workers.dev/api/health', {
      headers: { Origin: 'https://winter-collection.jubair-assdi.workers.dev' }
    }), env);
    assert.strictEqual(okCors.status, 200);
    assert.strictEqual(okCors.headers.get('access-control-allow-origin'), 'https://winter-collection.jubair-assdi.workers.dev');

    const badCors = await worker.fetch(new Request('https://example.workers.dev/api/health', {
      headers: { Origin: 'https://evil.example.com' }
    }), env);
    assert.strictEqual(badCors.status, 403);
    assert.strictEqual(badCors.headers.get('access-control-allow-origin'), null);

    // 4. Internal 500 error does not leak internal error message
    const brokenEnv = {
      DB: {
        prepare() {
          return {
            async all() { throw new Error('SENSITIVE_SQLITE_INTERNAL_DETAIL'); }
          };
        }
      }
    };
    const err500Res = await worker.fetch(new Request('https://example.workers.dev/api/products'), brokenEnv);
    assert.strictEqual(err500Res.status, 500);
    const err500Body = await err500Res.json();
    assert.strictEqual(err500Body.success, false);
    assert.ok(!err500Body.message.includes('SENSITIVE_SQLITE_INTERNAL_DETAIL'));

    // 5. Rate limit on POST /api/orders (429 after 30 requests)
    let got429 = false;
    for (let i = 0; i < 32; i++) {
      const r = await worker.fetch(new Request('https://example.workers.dev/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.77' },
        body: JSON.stringify({ customer: { name: 'Rate' }, items: [] })
      }), env);
      if (r.status === 429) {
        got429 = true;
        assert.ok(Number(r.headers.get('retry-after')) >= 1);
        break;
      }
    }
    assert.strictEqual(got429, true, 'Worker POST /api/orders must rate limit after 30 requests');
  });

  test('Worker enforces admin authentication (10594042 default, ADMIN_PASSWORD override, 401 on protected routes)', async () => {
    // 1. Unauthenticated & tampered-token requests to all protected routes return 401
    const protectedEndpoints = [
      { method: 'GET', path: '/api/admin/verify' },
      { method: 'GET', path: '/api/orders' },
      { method: 'GET', path: '/api/orders/ORD-NONE' },
      { method: 'PUT', path: '/api/orders/ORD-NONE/status', body: { status: 'Confirmed' } },
      { method: 'GET', path: '/api/stats' },
      { method: 'POST', path: '/api/products', body: { name: 'Unauth', price: 500 } },
      { method: 'PUT', path: '/api/products/prod-1', body: { name: 'Unauth' } },
      { method: 'DELETE', path: '/api/products/prod-1' }
    ];

    for (const ep of protectedEndpoints) {
      const noAuthRes = await worker.fetch(new Request(`https://example.workers.dev${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      }), env);
      assert.strictEqual(noAuthRes.status, 401, `Worker must return 401 for unauthenticated ${ep.method} ${ep.path}`);

      const badAuthRes = await worker.fetch(new Request(`https://example.workers.dev${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fake.token.sig' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      }), env);
      assert.strictEqual(badAuthRes.status, 401, `Worker must return 401 for invalid token on ${ep.method} ${ep.path}`);
    }

    // 2. Wrong/empty password rejected
    const emptyLogin = await getAdminToken(env, '');
    assert.strictEqual(emptyLogin.status, 400);
    const wrongLogin = await getAdminToken(env, '00000000');
    assert.strictEqual(wrongLogin.status, 401);

    // 3. Verify valid token works on /api/admin/verify
    const verifyRes = await worker.fetch(new Request('https://example.workers.dev/api/admin/verify', {
      headers: { Authorization: `Bearer ${adminToken}` }
    }), env);
    assert.strictEqual(verifyRes.status, 200);
    const verifyData = await verifyRes.json();
    assert.strictEqual(verifyData.authenticated, true);

    // 4. ADMIN_PASSWORD env var override works and invalidates previous token
    const customEnv = { ...env, ADMIN_PASSWORD: 'worker-custom-secret' };
    const oldPassCustom = await getAdminToken(customEnv, '10594042');
    assert.strictEqual(oldPassCustom.status, 401);

    const oldTokenCustom = await worker.fetch(new Request('https://example.workers.dev/api/stats', {
      headers: { Authorization: `Bearer ${adminToken}` }
    }), customEnv);
    assert.strictEqual(oldTokenCustom.status, 401);

    const newPassCustom = await getAdminToken(customEnv, 'worker-custom-secret');
    assert.strictEqual(newPassCustom.status, 200);
    const statsCustom = await worker.fetch(new Request('https://example.workers.dev/api/stats', {
      headers: { Authorization: `Bearer ${newPassCustom.data.token}` }
    }), customEnv);
    assert.strictEqual(statsCustom.status, 200);

    // 5. Expired token (after 24h TTL) is rejected with 401
    const origNow = Date.now;
    try {
      Date.now = () => origNow() + 25 * 60 * 60 * 1000;
      const expiredVerify = await worker.fetch(new Request('https://example.workers.dev/api/admin/verify', {
        headers: { Authorization: `Bearer ${adminToken}` }
      }), env);
      assert.strictEqual(expiredVerify.status, 401);

      const expiredStats = await worker.fetch(new Request('https://example.workers.dev/api/stats', {
        headers: { Authorization: `Bearer ${adminToken}` }
      }), env);
      assert.strictEqual(expiredStats.status, 401);
    } finally {
      Date.now = origNow;
    }

    // 6. Worker login rate limit (429 after 20 requests from same IP)
    let login429 = false;
    for (let i = 0; i < 22; i++) {
      const r = await worker.fetch(new Request('https://example.workers.dev/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.42' },
        body: JSON.stringify({ password: 'wrong' })
      }), env);
      if (r.status === 429) {
        login429 = true;
        assert.ok(Number(r.headers.get('retry-after')) >= 1);
        break;
      }
    }
    assert.strictEqual(login429, true, 'Worker POST /api/admin/login must rate limit after 20 requests');
  });
});
