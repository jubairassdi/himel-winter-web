-- HIMEL Winter Clothing Store - SQLite / Cloudflare D1 Schema

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  nameEn TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'jackets',
  price REAL NOT NULL DEFAULT 0,
  salePrice REAL NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT 'assets/images/himalayan-jacket.jpg',
  sizes TEXT NOT NULL DEFAULT '["M","L","XL"]',
  colors TEXT NOT NULL DEFAULT '["Standard"]',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  rating REAL NOT NULL DEFAULT 5.0,
  reviewsCount INTEGER NOT NULL DEFAULT 0,
  isFeatured INTEGER NOT NULL DEFAULT 0,
  badge TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL,
  updatedAt TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customerName TEXT NOT NULL,
  customerPhone TEXT NOT NULL,
  customerAddress TEXT NOT NULL,
  customerDistrict TEXT NOT NULL DEFAULT 'ঢাকা (Dhaka)',
  customerNotes TEXT NOT NULL DEFAULT '',
  subtotal REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  couponCode TEXT NOT NULL DEFAULT '',
  deliveryFee REAL NOT NULL DEFAULT 60,
  total REAL NOT NULL DEFAULT 0,
  paymentMethod TEXT NOT NULL DEFAULT 'Cash on Delivery',
  status TEXT NOT NULL DEFAULT 'Pending',
  createdAt TEXT NOT NULL,
  updatedAt TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orderId TEXT NOT NULL,
  productId TEXT NOT NULL,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  size TEXT NOT NULL DEFAULT 'Free Size',
  color TEXT NOT NULL DEFAULT 'Standard',
  quantity INTEGER NOT NULL,
  itemTotal REAL NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (orderId) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(isFeatured);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_orderId ON order_items(orderId);
