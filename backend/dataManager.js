const fs = require('fs');
const path = require('path');
const { db, DB_PATH, runTransaction } = require('./db');

const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

const initialProducts = [
  {
    "id": "prod-1",
    "name": "হিমালয়ান আল্ট্রা-ওয়ার্ম পাফার জ্যাকেট",
    "nameEn": "Himalayan Ultra-Warm Puffer Jacket",
    "category": "jackets",
    "price": 3800,
    "salePrice": 2950,
    "description": "ঘন শীতে চরম উষ্ণতা প্রদানকারী প্রিমিয়াম ওয়াটারপ্রুফ পাফার জ্যাকেট। উচ্চমানের ডাউন ফিলিং, উইন্ডপ্রুফ জিপার এবং থার্মাল ইনার হুড সহ তৈরি। বাইকার ও ট্রাভেলারদের জন্য সেরা পছন্দ।",
    "image": "assets/images/himalayan-jacket.jpg",
    "sizes": [
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colors": [
      "Black",
      "Navy Blue",
      "Olive Green"
    ],
    "stock": 25,
    "rating": 4.9,
    "reviewsCount": 38,
    "isFeatured": true,
    "badge": "Best Seller",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-2",
    "name": "প্রিমিয়াম কটন ফ্লিস উইন্টার হুডি",
    "nameEn": "Heavyweight Cotton Fleece Hoodie",
    "category": "hoodies",
    "price": 1850,
    "salePrice": 1450,
    "description": "৩৫০+ জিএসএম পিওর কটন ফ্লিস দিয়ে তৈরি আরামদায়ক ও স্টাইলিশ উইন্টার হুডি। ডাবল লেয়ার হুড, ড্রস্ট্রিং এবং চওড়া ক্যাঙ্গারু পকেট। ধোয়ার পরও কালার ও ফ্যাব্রিক নষ্ট হবে না।",
    "image": "assets/images/products/prod-2.jpg",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "colors": [
      "Jet Black",
      "Heather Grey",
      "Maroon",
      "Forest Green"
    ],
    "stock": 40,
    "rating": 4.8,
    "reviewsCount": 64,
    "isFeatured": true,
    "badge": "Trending",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-3",
    "name": "কাশ্মীরি স্টাইল পিওর উলের শাল",
    "nameEn": "Kashmiri Pattern Woolen Shawl / Chador",
    "category": "shawls",
    "price": 2400,
    "salePrice": 1890,
    "description": "ঐতিহ্যবাহী সূচিকর্ম ও প্রিমিয়াম সফট উলে তৈরি জেনুইন কাশ্মীরি স্টাইল শাল। অত্যন্ত মার্জিত এবং সবার পরিধানযোগ্য আভিজাত্যপূর্ণ পোশাক। বিয়ে বা যে কোনো অনুষ্ঠানে বিশেষ ছোঁয়া এনে দেয়।",
    "image": "assets/images/products/prod-3.jpg",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Camel Brown",
      "Royal Blue",
      "Maroon",
      "Charcoal"
    ],
    "stock": 18,
    "rating": 5,
    "reviewsCount": 29,
    "isFeatured": true,
    "badge": "Popular",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-4",
    "name": "মেরিনো উল টার্টলনেক সোয়েটার",
    "nameEn": "Merino Wool Turtleneck Sweater",
    "category": "sweaters",
    "price": 2200,
    "salePrice": 1750,
    "description": "সফট ও লাইটওয়েট মেরিনো ব্লেন্ড উলের আরামদায়ক টার্টলনেক সোয়েটার। ব্লেজার বা জ্যাকেটের নিচে পরার জন্য অত্যন্ত উপযোগী। সারাদিন পরে থাকলেও বিন্দুমাত্র অস্বস্তি লাগে না।",
    "image": "assets/images/products/prod-4.jpg",
    "sizes": [
      "M",
      "L",
      "XL"
    ],
    "colors": [
      "Off White",
      "Black",
      "Burgundy"
    ],
    "stock": 30,
    "rating": 4.7,
    "reviewsCount": 22,
    "isFeatured": true,
    "badge": "New",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-5",
    "name": "ক্লাসিক উইন্টার উলেন ওভারকোট",
    "nameEn": "Classic Tailored Winter Wool Overcoat",
    "category": "jackets",
    "price": 5200,
    "salePrice": 4200,
    "description": "লং ফরমাল ও ক্যাজুয়াল স্টাইলের ভারী উলের ট্রেঞ্চ ওভারকোট। শীতে স্মার্ট ও এক্সিকিউটিভ লুক নিশ্চিত করে। ডিপ সাইড পকেট ও ভেতর পকেট সহ আরামদায়ক সাটিন লাইনিং।",
    "image": "assets/images/products/prod-5.jpg",
    "sizes": [
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colors": [
      "Charcoal Grey",
      "Camel",
      "Midnight Navy"
    ],
    "stock": 15,
    "rating": 4.9,
    "reviewsCount": 17,
    "isFeatured": false,
    "badge": "Premium",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-6",
    "name": "থার্মাল বেসলেয়ার সেট (টপ + বটম)",
    "nameEn": "Thermal Underwear Base Layer Set",
    "category": "thermal",
    "price": 1450,
    "salePrice": 1100,
    "description": "শরীরকে সবসময় স্বাভাবিক তাপমাত্রায় রাখার জন্য থার্মাল ইনার সেট। সফট মাইক্রোফ্লিস লাইনিং ও ব্রিদেবল স্ট্রেচ ফ্যাব্রিক। যে কোনো পোশাকের নিচে একদম স্লিম ফিট হয়ে থাকে।",
    "image": "assets/images/products/prod-6.jpg",
    "sizes": [
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colors": [
      "Dark Grey",
      "Black"
    ],
    "stock": 50,
    "rating": 4.8,
    "reviewsCount": 51,
    "isFeatured": false,
    "badge": "Must Have",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-7",
    "name": "বম্বার জ্যাকেট উইথ ফ্লিস লাইনিং",
    "nameEn": "Fleece-Lined Winter Bomber Jacket",
    "category": "jackets",
    "price": 3100,
    "salePrice": 2450,
    "description": "আরামদায়ক রিবড কলার ও কাফ সহ উইন্ডপ্রুফ নাইলন শেল এবং নরম ফ্লিস লাইনিং বম্বার জ্যাকেট। বাইকিং এবং দৈনন্দিন ব্যবহারের জন্য অতুলনীয় স্টাইল ও সুরক্ষা।",
    "image": "assets/images/products/prod-7.jpg",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "colors": [
      "Army Green",
      "Black",
      "Navy"
    ],
    "stock": 22,
    "rating": 4.6,
    "reviewsCount": 19,
    "isFeatured": false,
    "badge": "",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-8",
    "name": "নর্ডিক প্যাটার্ন নিটেড কার্ডিগান",
    "nameEn": "Nordic Pattern Cable Knit Cardigan",
    "category": "sweaters",
    "price": 2600,
    "salePrice": 2100,
    "description": "হ্যান্ড-নিট ফিলিং ও প্রিমিয়াম উলের ক্যাবল নিট বোতামযুক্ত কার্ডিগান। ঠান্ডা হাওয়ায় অত্যন্ত আরামদায়ক এবং যেকোনো শার্টের সাথে দারুণ কম্বিনেশন তৈরি করে।",
    "image": "assets/images/products/prod-8.jpg",
    "sizes": [
      "M",
      "L",
      "XL"
    ],
    "colors": [
      "Beige",
      "Navy Blue",
      "Rust Brown"
    ],
    "stock": 20,
    "rating": 4.7,
    "reviewsCount": 15,
    "isFeatured": false,
    "badge": "",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-9",
    "name": "উইন্টার কম্বো প্যাক: বিনি টুপি + মাফলার + টাচস্ক্রিন গ্লাভস",
    "nameEn": "Winter 3-in-1 Beanie, Muffler & Gloves Set",
    "category": "thermal",
    "price": 950,
    "salePrice": 699,
    "description": "একসাথে তিনটি শীতের অত্যাবশ্যকীয় এক্সেসরিজ: মোটা উলের বিনি ক্যাপ, সফট মাফলার ও মোবাইল চালানোর উপযোগী টাচস্ক্রিন গ্লাভস। শীতে কুয়াশা ও ঠান্ডার বিরুদ্ধে সম্পূর্ণ প্রোটেকশন।",
    "image": "assets/images/products/prod-9.jpg",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Black",
      "Grey",
      "Navy",
      "Coffee"
    ],
    "stock": 60,
    "rating": 4.9,
    "reviewsCount": 88,
    "isFeatured": true,
    "badge": "Hot Combo",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-10",
    "name": "ওভারসাইজড ড্রপ-শোল্ডার জিপ হুডি",
    "nameEn": "Oversized Drop-Shoulder Zip Hoodie",
    "category": "hoodies",
    "price": 2100,
    "salePrice": 1650,
    "description": "ট্রেন্ডি ড্রপ শোল্ডার কাট, ফুল মেটাল জিপার ও হেভিওয়েট ফ্লিস ফ্যাব্রিক। জিম, ক্যাজুয়াল আউটিং কিংবা আড্ডার জন্য বর্তমানে তরুণদের এক নম্বর চয়েজ।",
    "image": "assets/images/products/prod-10.jpg",
    "sizes": [
      "M",
      "L",
      "XL"
    ],
    "colors": [
      "Charcoal",
      "White",
      "Coffee Brown"
    ],
    "stock": 28,
    "rating": 4.8,
    "reviewsCount": 34,
    "isFeatured": false,
    "badge": "",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-11",
    "name": "প্রিমিয়াম পশমিনা উল মাফলার",
    "nameEn": "Luxury Pashmina Blend Muffler",
    "category": "shawls",
    "price": 1200,
    "salePrice": 850,
    "description": "সুপার সফট ও মসৃণ টেক্সচারের আধুনিক প্রিন্ট মাফলার। স্যুট, ব্লেজার কিংবা যেকোনো জ্যাকেটের সাথে চমৎকার মানানসই। অত্যন্ত হালকা ও উষ্ণ।",
    "image": "assets/images/products/prod-11.jpg",
    "sizes": [
      "Free Size"
    ],
    "colors": [
      "Solid Olive",
      "Classic Grey",
      "Solid Grey"
    ],
    "stock": 35,
    "rating": 4.8,
    "reviewsCount": 42,
    "isFeatured": false,
    "badge": "",
    "createdAt": "2026-11-22T04:28:46.049Z"
  },
  {
    "id": "prod-12",
    "name": "কর্ডরয় উইন্টার শার্ট জ্যাকেট (Shacket)",
    "nameEn": "Heavy Corduroy Winter Shacket",
    "category": "jackets",
    "price": 2500,
    "salePrice": 1950,
    "description": "শীতের জন্য পারফেক্ট হেভি কর্ডরয় ফ্যাব্রিকের ওভারশার্ট বা শ্যাকেট। ডুয়াল ফ্ল্যাপ চেস্ট পকেট সহ আধুনিক কার্ভড হেম কাট। টি-শার্টের ওপর খুলে বা বন্ধ করে পরার চমৎকার পোশাক।",
    "image": "assets/images/products/prod-12.jpg",
    "sizes": [
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colors": [
      "Navy Blue",
      "Olive Green",
      "Charcoal Black"
    ],
    "stock": 19,
    "rating": 4.7,
    "reviewsCount": 25,
    "isFeatured": false,
    "badge": "",
    "createdAt": "2026-11-22T04:28:46.049Z"
  }
];
const initialOrders = [
  {
    id: "ORD-2026-1001",
    customer: {
      name: "আব্দুর রহমান",
      phone: "01712345678",
      address: "বাড়ি #২৪, রোড #১০, সেক্টর #১১, উত্তরা",
      district: "ঢাকা (Dhaka)",
      notes: "বিকাল ৫টার পর ডেলিভারি দিলে ভালো হয়।"
    },
    items: [
      {
        productId: "prod-1",
        name: "হিমালয়ান আল্ট্রা-ওয়ার্ম পাফার জ্যাকেট",
        price: 2950,
        size: "L",
        color: "Black",
        quantity: 1,
        itemTotal: 2950
      },
      {
        productId: "prod-9",
        name: "উইন্টার কম্বো প্যাক: বিনি টুপি + মাফলার + টাচস্ক্রিন গ্লাভস",
        price: 699,
        size: "Free Size",
        color: "Black",
        quantity: 1,
        itemTotal: 699
      }
    ],
    subtotal: 3649,
    discount: 365,
    couponCode: "WINTER10",
    deliveryFee: 60,
    total: 3344,
    paymentMethod: "Cash on Delivery",
    status: "Delivered",
    createdAt: "2026-11-15T10:30:00.000Z"
  },
  {
    id: "ORD-2026-1002",
    customer: {
      name: "তানজিলা আক্তার",
      phone: "01898765432",
      address: "জিইসি মোড়, নাসিরাবাদ, চট্টগ্রাম",
      district: "চট্টগ্রাম (Chattogram)",
      notes: "আসার আগে কল করবেন।"
    },
    items: [
      {
        productId: "prod-3",
        name: "কাশ্মীরি স্টাইল পিওর উলের শাল",
        price: 1890,
        size: "Free Size",
        color: "Camel Brown",
        quantity: 1,
        itemTotal: 1890
      }
    ],
    subtotal: 1890,
    discount: 0,
    couponCode: "",
    deliveryFee: 120,
    total: 2010,
    paymentMethod: "bKash / Nagad",
    status: "Shipped",
    createdAt: "2026-11-16T14:15:00.000Z"
  },
  {
    id: "ORD-2026-1003",
    customer: {
      name: "মেহেদী হাসান",
      phone: "01911223344",
      address: "ধানমন্ডি ৪/এ, ঢাকা",
      district: "ঢাকা (Dhaka)",
      notes: ""
    },
    items: [
      {
        productId: "prod-2",
        name: "প্রিমিয়াম কটন ফ্লিস উইন্টার হুডি",
        price: 1450,
        size: "XL",
        color: "Jet Black",
        quantity: 2,
        itemTotal: 2900
      }
    ],
    subtotal: 2900,
    discount: 580,
    couponCode: "WINTER20",
    deliveryFee: 60,
    total: 2380,
    paymentMethod: "Cash on Delivery",
    status: "Pending",
    createdAt: "2026-11-17T09:20:00.000Z"
  }
];

function safeParseJsonArray(str, fallback = []) {
  if (Array.isArray(str)) return str;
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function mapProductRow(row) {
  if (!row) return null;
  const product = {
    id: row.id,
    name: row.name,
    nameEn: row.nameEn || '',
    category: row.category || 'jackets',
    price: Number(row.price) || 0,
    salePrice: Number(row.salePrice) || 0,
    description: row.description || '',
    image: normalizeProductImage(row.image),
    sizes: safeParseJsonArray(row.sizes, ['M', 'L', 'XL']),
    colors: safeParseJsonArray(row.colors, ['Standard']),
    stock: Number(row.stock) || 0,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : 5.0,
    reviewsCount: row.reviewsCount !== null && row.reviewsCount !== undefined ? Number(row.reviewsCount) : 0,
    isFeatured: Boolean(row.isFeatured),
    badge: row.badge || '',
    createdAt: row.createdAt
  };
  if (row.updatedAt) {
    product.updatedAt = row.updatedAt;
  }
  return product;
}

function mapOrderRow(orderRow, itemRows) {
  if (!orderRow) return null;
  const order = {
    id: orderRow.id,
    customer: {
      name: orderRow.customerName,
      phone: orderRow.customerPhone,
      address: orderRow.customerAddress,
      district: orderRow.customerDistrict,
      notes: orderRow.customerNotes || ''
    },
    items: (itemRows || []).map(item => {
      const mapped = {
        productId: item.productId,
        name: item.name,
        price: Number(item.price) || 0,
        size: item.size || 'Free Size',
        color: item.color || 'Standard',
        quantity: Number(item.quantity) || 1,
        itemTotal: Number(item.itemTotal) || 0
      };
      if (item.image) {
        mapped.image = item.image;
      }
      return mapped;
    }),
    subtotal: Number(orderRow.subtotal) || 0,
    discount: Number(orderRow.discount) || 0,
    couponCode: orderRow.couponCode || '',
    deliveryFee: Number(orderRow.deliveryFee) || 0,
    total: Number(orderRow.total) || 0,
    paymentMethod: orderRow.paymentMethod || 'Cash on Delivery',
    status: orderRow.status || 'Pending',
    createdAt: orderRow.createdAt
  };
  if (orderRow.updatedAt) {
    order.updatedAt = orderRow.updatedAt;
  }
  return order;
}

const insertProductStmt = db.prepare(`
  INSERT INTO products (
    id, name, nameEn, category, price, salePrice, description, image,
    sizes, colors, stock, rating, reviewsCount, isFeatured, badge, createdAt, updatedAt
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertOrderStmt = db.prepare(`
  INSERT INTO orders (
    id, customerName, customerPhone, customerAddress, customerDistrict, customerNotes,
    subtotal, discount, couponCode, deliveryFee, total, paymentMethod, status, createdAt, updatedAt
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertOrderItemStmt = db.prepare(`
  INSERT INTO order_items (
    orderId, productId, name, price, size, color, quantity, itemTotal, image
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

function insertProductRecord(p) {
  insertProductStmt.run(
    p.id,
    p.name,
    p.nameEn || '',
    p.category || 'jackets',
    Number(p.price) || 0,
    p.salePrice !== undefined && p.salePrice !== null ? Number(p.salePrice) : (Number(p.price) || 0),
    p.description || '',
    p.image || 'assets/images/placeholder.svg',
    JSON.stringify(Array.isArray(p.sizes) && p.sizes.length > 0 ? p.sizes : ['M', 'L', 'XL']),
    JSON.stringify(Array.isArray(p.colors) && p.colors.length > 0 ? p.colors : ['Standard']),
    Number.isInteger(p.stock) ? p.stock : (parseInt(p.stock, 10) || 0),
    p.rating !== undefined && p.rating !== null ? Number(p.rating) : 5.0,
    p.reviewsCount !== undefined && p.reviewsCount !== null ? parseInt(p.reviewsCount, 10) : 0,
    p.isFeatured ? 1 : 0,
    p.badge || '',
    p.createdAt || new Date().toISOString(),
    p.updatedAt || null
  );
}

function insertOrderRecord(o) {
  const customer = o.customer || {};
  insertOrderStmt.run(
    o.id,
    customer.name || '',
    customer.phone || '',
    customer.address || '',
    customer.district || 'ঢাকা (Dhaka)',
    customer.notes || '',
    Number(o.subtotal) || 0,
    Number(o.discount) || 0,
    o.couponCode || '',
    Number(o.deliveryFee) || 0,
    Number(o.total) || 0,
    o.paymentMethod || 'Cash on Delivery',
    o.status || 'Pending',
    o.createdAt || new Date().toISOString(),
    o.updatedAt || null
  );
  for (const item of (o.items || [])) {
    insertOrderItemStmt.run(
      o.id,
      item.productId,
      item.name,
      Number(item.price) || 0,
      item.size || 'Free Size',
      item.color || 'Standard',
      parseInt(item.quantity, 10) || 1,
      Number(item.itemTotal) || 0,
      item.image || ''
    );
  }
}

function readLegacyJsonArray(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch (_) {
    return null;
  }
}

// Reset data to original seeds (useful for test isolation and factory reset)
function resetData() {
  runTransaction(() => {
    db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM products;');
    for (const p of initialProducts) {
      insertProductRecord(p);
    }
    for (const o of initialOrders) {
      insertOrderRecord(o);
    }
  });
}

// Initialize SQLite tables with legacy JSON data or default seeds if empty
function initializeData() {
  const prodCount = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  const orderCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;

  if (prodCount === 0) {
    const legacyProducts = readLegacyJsonArray(PRODUCTS_FILE) || initialProducts;
    runTransaction(() => {
      for (const p of legacyProducts) {
        insertProductRecord(p);
      }
    });
  }

  if (orderCount === 0) {
    const legacyOrders = readLegacyJsonArray(ORDERS_FILE) || initialOrders;
    runTransaction(() => {
      for (const o of legacyOrders) {
        insertOrderRecord(o);
      }
    });
  }
}

initializeData();

// Products functions
// Normalize image path for seamless file:// and http:// compatibility
// Strict image & model safety rules: NO female models, NO human heads/faces.
// Only headless product imagery (flat-lay, folded, hanger, ghost mannequin, or neck-down torso) is permitted.
const DISALLOWED_IMAGE_KEYWORDS = [
  'woman', 'women', 'female', 'females', 'girl', 'girls', 'lady', 'ladies', 'model-f',
  '\u09ae\u09b9\u09bf\u09b2\u09be', '\u09a8\u09be\u09b0\u09c0', '\u09ae\u09c7\u09af\u09bc\u09c7', '\u09b2\u09c7\u09a1\u09bf\u09b8', '\u09b0\u09ae\u09a3\u09c0',
  'face', 'faces', 'headshot', 'portrait', 'portraits', 'facial', 'selfie',
  '\u09ae\u09c1\u0996', '\u09ae\u09be\u09a5\u09be', '\u099a\u09c7\u09b9\u09be\u09b0\u09be', '\u09ae\u09c1\u0996\u09ae\u09a3\u09cd\u09a1\u09b2'
];

const DISALLOWED_IMAGE_KEYWORDS_EN = /\b(women|womens|woman|womans|female|females|girl|girls|lady|ladies|model-f|face|faces|head|heads|headshot|portrait|portraits|facial|selfie)\b/i;
const DISALLOWED_IMAGE_KEYWORDS_BN = /(\u09ae\u09b9\u09bf\u09b2\u09be|\u09a8\u09be\u09b0\u09c0|\u09ae\u09c7\u09af\u09bc\u09c7|\u09ae\u09c7\u09df\u09c7|\u09b2\u09c7\u09a1\u09bf|\u09b2\u09c7\u09a1\u09bf\u09b8|\u09b2\u09c7\u09a1\u09bf\u099c|\u09b0\u09ae\u09a3\u09c0|\u0995\u09c1\u09b0\u09cd\u09a4\u09bf|\u09ae\u09c1\u0996|\u09ae\u09be\u09a5\u09be|\u099a\u09c7\u09b9\u09be\u09b0\u09be|\u09ae\u09c1\u0996\u09ae\u09a3\u09cd\u09a1\u09b2|\u09aa\u09cd\u09b0\u09a4\u09bf\u0995\u09c3\u09a4\u09bf|\u09b8\u09c7\u09b2\u09ab\u09bf)/;

const DISALLOWED_CONTEXT_KEYWORDS_EN = /\b(women|womens|woman|womans|female|females|girl|girls|lady|ladies|she|her)\b/i;
const DISALLOWED_CONTEXT_KEYWORDS_BN = /(\u09ae\u09b9\u09bf\u09b2\u09be|\u09a8\u09be\u09b0\u09c0|\u09ae\u09c7\u09af\u09bc\u09c7|\u09ae\u09c7\u09df\u09c7|\u09b2\u09c7\u09a1\u09bf|\u09b2\u09c7\u09a1\u09bf\u09b8|\u09b2\u09c7\u09a1\u09bf\u099c|\u09b0\u09ae\u09a3\u09c0|\u0995\u09c1\u09b0\u09cd\u09a4\u09bf)/;

const DISALLOWED_FACE_KEYWORDS_EN = /\b(face|faces|head|heads|portrait|portraits|headshot|headshots|facial|selfie|selfies)\b/i;
const DISALLOWED_FACE_KEYWORDS_BN = /(\u09ae\u09c1\u0996|\u09ae\u09be\u09a5\u09be|\u099a\u09c7\u09b9\u09be\u09b0\u09be|\u09ae\u09c1\u0996\u09ae\u09a3\u09cd\u09a1\u09b2|\u09aa\u09cd\u09b0\u09a4\u09bf\u0995\u09c3\u09a4\u09bf|\u09b8\u09c7\u09b2\u09ab\u09bf)/;

const DISALLOWED_STOCK_IDS = [
  'photo-1509967419530-da38b4704bc6',
  'photo-1539571696357-5a69c17a67c6',
  'photo-1514866726862-0f081731e63f',
  'photo-1617137984095-74e4e5e3613f',
  'photo-1470071131384-001b85755536',
  'photo-1569664605474-34544575faea',
  'photo-1500625597061-d472abd2afbb',
  'photo-1529946825183-536c6317f60e'
];

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const ALLOWED_PAYMENT_METHODS = ['Cash on Delivery', 'bKash / Nagad'];

function isSafeImageSource(rawStr) {
  const str = String(rawStr || '').trim();
  if (!str) return true;
  if (/[\x00-\x1f\x7f<>"'`]/.test(str)) {
    return false;
  }
  if (/^data:/i.test(str)) {
    return SAFE_DATA_IMAGE_REGEX.test(str);
  }
  if (/^https?:\/\//i.test(str)) {
    try {
      const parsed = new URL(str);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }
  if (str.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(str)) {
    return false;
  }
  if (str.includes('..') || str.includes('\\')) {
    return false;
  }
  const cleanRel = str.replace(/^\/+/, '').split(/[?#]/)[0].toLowerCase();
  if (cleanRel.endsWith('.svg') && cleanRel !== 'assets/images/placeholder.svg') {
    return false;
  }
  return true;
}

function validateProductImageSafety(imageStr, context = {}) {
  const fullContext = ((context.name || '') + ' ' + (context.nameEn || '') + ' ' + (context.description || '') + ' ' + (context.category || '') + ' ' + (context.badge || '') + ' ' + (Array.isArray(context.tags) ? context.tags.join(' ') : (context.tags || ''))).toLowerCase();
  const normalizedContext = fullContext.replace(/[_\-+%./\\?&=]/g, ' ');

  // 1. Text context checks: disallow female models/women references
  if (DISALLOWED_CONTEXT_KEYWORDS_EN.test(normalizedContext) || DISALLOWED_CONTEXT_KEYWORDS_BN.test(fullContext)) {
    return {
      valid: false,
      error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা নারী মডেলের পোশাক প্রদর্শন ও বিবরণ সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র পুরুষ ও সাধারণ শীতবস্ত্র অনুমোদিত।'
    };
  }

  // 2. Text context checks: disallow human faces, heads, portraits or selfies
  if (DISALLOWED_FACE_KEYWORDS_EN.test(normalizedContext) || DISALLOWED_FACE_KEYWORDS_BN.test(fullContext)) {
    return {
      valid: false,
      error: 'এই প্ল্যাটফর্মে মানুষের মুখ, মাথা বা পোট্রেট ছবি ও বিবরণ সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র হেডলেস, ফ্ল্যাট-লে বা হ্যাঙ্গার পোশাক অনুমোদিত।'
    };
  }

  // 3. Image URL / path checks
  if (imageStr) {
    const rawStr = String(imageStr).trim();
    if (!isSafeImageSource(rawStr)) {
      return {
        valid: false,
        error: 'অবৈধ বা অনিরাপদ ইমেজ URL অথবা ফরম্যাট। শুধুমাত্র http(s), নিরাপদ data:image (JPG, PNG, WEBP, GIF, AVIF) অথবা লোকাল অ্যাসেট পাথ অনুমোদিত।'
      };
    }

    for (const id of DISALLOWED_STOCK_IDS) {
      if (rawStr.toLowerCase().includes(id.toLowerCase())) {
        return {
          valid: false,
          error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা মানুষের মুখের ছবি ব্যবহার সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র ফ্যাব্রিক, হ্যাঙ্গার, ফ্ল্যাট-লে বা হেডলেস পোশাকের ছবি অনুমোদিত।'
        };
      }
    }

    if (!/^data:image\//i.test(rawStr)) {
      const normalizedStr = rawStr.toLowerCase().replace(/[_\-+%./\\?&=]/g, ' ');
      if (DISALLOWED_IMAGE_KEYWORDS_EN.test(normalizedStr) || DISALLOWED_IMAGE_KEYWORDS_BN.test(rawStr)) {
        return {
          valid: false,
          error: 'এই প্ল্যাটফর্মে কোনো মহিলা বা মানুষের মুখের ছবি ব্যবহার সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র ফ্যাব্রিক, হ্যাঙ্গার, ফ্ল্যাট-লে বা হেডলেস পোশাকের ছবি অনুমোদিত।'
        };
      }
    }
  }

  return { valid: true };
}

function normalizeProductImage(img) {
  if (!img || !String(img).trim()) {
    return 'assets/images/placeholder.svg';
  }
  let str = String(img).trim();
  const safety = validateProductImageSafety(str);
  if (!safety.valid) {
    return 'assets/images/placeholder.svg';
  }
  if (/^(https?:\/\/|data:image\/)/i.test(str)) {
    return str;
  }
  if (str.startsWith('/')) {
    str = str.replace(/^\/+/, '');
  }
  return str;
}

function getEffectivePrice(p) {
  if (typeof p.salePrice === 'number' && p.salePrice >= 0 && p.salePrice < p.price) {
    return p.salePrice;
  }
  return typeof p.price === 'number' ? p.price : 0;
}

function getProducts(filters = {}) {
  const rows = db.prepare('SELECT * FROM products ORDER BY rowid ASC').all();
  let products = rows.map(mapProductRow);

  if (filters.category && filters.category !== 'all') {
    products = products.filter(p => p.category && p.category.toLowerCase() === filters.category.toLowerCase());
  }

  if (filters.search) {
    const s = filters.search.toLowerCase().trim();
    products = products.filter(p =>
      (p.id && p.id.toLowerCase().includes(s)) ||
      (p.name && p.name.toLowerCase().includes(s)) ||
      (p.nameEn && p.nameEn.toLowerCase().includes(s)) ||
      (p.description && p.description.toLowerCase().includes(s)) ||
      (p.category && p.category.toLowerCase().includes(s)) ||
      (p.badge && p.badge.toLowerCase().includes(s))
    );
  }

  if (filters.featured === 'true' || filters.featured === true) {
    products = products.filter(p => p.isFeatured === true);
  }

  if (filters.minPrice !== undefined && filters.minPrice !== null && filters.minPrice !== '') {
    const min = parseFloat(filters.minPrice);
    if (!isNaN(min)) {
      products = products.filter(p => getEffectivePrice(p) >= min);
    }
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== null && filters.maxPrice !== '') {
    const max = parseFloat(filters.maxPrice);
    if (!isNaN(max)) {
      products = products.filter(p => getEffectivePrice(p) <= max);
    }
  }

  if (filters.sort) {
    if (filters.sort === 'featured') {
      products.sort((a, b) => {
        if (b.isFeatured !== a.isFeatured) return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        return (b.rating || 0) - (a.rating || 0);
      });
    } else if (filters.sort === 'price-asc') {
      products.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (filters.sort === 'price-desc') {
      products.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    } else if (filters.sort === 'rating') {
      products.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (filters.sort === 'newest') {
      products.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
  }

  return products;
}

function getProductById(id) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  return mapProductRow(row);
}

function createProduct(productData) {
  let newId = `prod-${Date.now()}`;
  if (db.prepare('SELECT 1 FROM products WHERE id = ?').get(newId)) {
    newId = `prod-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const price = Math.max(0, parseFloat(productData.price) || 0);

  let salePrice = price;
  if (productData.salePrice !== undefined && productData.salePrice !== '' && productData.salePrice !== null) {
    const sp = parseFloat(productData.salePrice);
    if (!isNaN(sp)) {
      salePrice = Math.min(price, Math.max(0, sp));
    }
  }

  const safety = validateProductImageSafety(productData.image, productData);
  if (!safety.valid) {
    throw new Error(safety.error);
  }

  const newProduct = {
    id: newId,
    name: productData.name ? String(productData.name).trim() : 'নতুন শীতবস্ত্র',
    nameEn: productData.nameEn ? String(productData.nameEn).trim() : '',
    category: productData.category ? String(productData.category).trim() : 'jackets',
    price: price,
    salePrice: salePrice,
    description: productData.description ? String(productData.description).trim() : '',
    image: normalizeProductImage(productData.image),
    sizes: Array.isArray(productData.sizes) && productData.sizes.length > 0 ? productData.sizes : ['M', 'L', 'XL'],
    colors: Array.isArray(productData.colors) && productData.colors.length > 0 ? productData.colors : ['Standard'],
    stock: Math.max(0, parseInt(productData.stock, 10) || 0),
    rating: productData.rating !== undefined && !isNaN(parseFloat(productData.rating)) ? Math.max(0, Math.min(5, parseFloat(productData.rating))) : 5.0,
    reviewsCount: productData.reviewsCount !== undefined && !isNaN(parseInt(productData.reviewsCount, 10)) ? Math.max(0, parseInt(productData.reviewsCount, 10)) : 0,
    isFeatured: Boolean(productData.isFeatured),
    badge: productData.badge ? String(productData.badge).trim() : '',
    createdAt: new Date().toISOString()
  };

  insertProductRecord(newProduct);
  return newProduct;
}

function updateProduct(id, updateData) {
  const current = getProductById(id);
  if (!current) return null;

  const safety = validateProductImageSafety(
    updateData.image !== undefined ? updateData.image : current.image,
    {
      name: updateData.name !== undefined ? updateData.name : current.name,
      nameEn: updateData.nameEn !== undefined ? updateData.nameEn : current.nameEn,
      description: updateData.description !== undefined ? updateData.description : current.description,
      category: updateData.category !== undefined ? updateData.category : current.category,
      badge: updateData.badge !== undefined ? updateData.badge : current.badge,
      tags: updateData.tags !== undefined ? updateData.tags : current.tags
    }
  );
  if (!safety.valid) {
    throw new Error(safety.error);
  }
  const newPrice = updateData.price !== undefined ? Math.max(0, parseFloat(updateData.price) || 0) : current.price;

  let newSalePrice = current.salePrice;
  if (updateData.salePrice !== undefined) {
    if (updateData.salePrice === '' || updateData.salePrice === null) {
      newSalePrice = newPrice;
    } else {
      const sp = parseFloat(updateData.salePrice);
      if (!isNaN(sp)) {
        newSalePrice = Math.min(newPrice, Math.max(0, sp));
      }
    }
  } else if (newPrice < current.salePrice) {
    newSalePrice = newPrice;
  }

  const updated = {
    ...current,
    name: updateData.name !== undefined ? String(updateData.name).trim() : current.name,
    nameEn: updateData.nameEn !== undefined ? String(updateData.nameEn).trim() : current.nameEn,
    category: updateData.category !== undefined ? String(updateData.category).trim() : current.category,
    price: newPrice,
    salePrice: newSalePrice,
    description: updateData.description !== undefined ? String(updateData.description).trim() : current.description,
    image: updateData.image !== undefined ? normalizeProductImage(updateData.image) : normalizeProductImage(current.image),
    sizes: Array.isArray(updateData.sizes) ? updateData.sizes : current.sizes,
    colors: Array.isArray(updateData.colors) ? updateData.colors : current.colors,
    stock: updateData.stock !== undefined ? Math.max(0, parseInt(updateData.stock, 10) || 0) : current.stock,
    rating: updateData.rating !== undefined && !isNaN(parseFloat(updateData.rating)) ? Math.max(0, Math.min(5, parseFloat(updateData.rating))) : current.rating,
    reviewsCount: updateData.reviewsCount !== undefined && !isNaN(parseInt(updateData.reviewsCount, 10)) ? Math.max(0, parseInt(updateData.reviewsCount, 10)) : current.reviewsCount,
    isFeatured: updateData.isFeatured !== undefined ? Boolean(updateData.isFeatured) : current.isFeatured,
    badge: updateData.badge !== undefined ? String(updateData.badge).trim() : current.badge,
    updatedAt: new Date().toISOString()
  };

  db.prepare(`
    UPDATE products SET
      name = ?, nameEn = ?, category = ?, price = ?, salePrice = ?, description = ?,
      image = ?, sizes = ?, colors = ?, stock = ?, rating = ?, reviewsCount = ?,
      isFeatured = ?, badge = ?, updatedAt = ?
    WHERE id = ?
  `).run(
    updated.name,
    updated.nameEn,
    updated.category,
    updated.price,
    updated.salePrice,
    updated.description,
    updated.image,
    JSON.stringify(updated.sizes),
    JSON.stringify(updated.colors),
    updated.stock,
    updated.rating,
    updated.reviewsCount,
    updated.isFeatured ? 1 : 0,
    updated.badge,
    updated.updatedAt,
    id
  );

  return updated;
}

function deleteProduct(id) {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  return result.changes > 0;
}

// Orders functions
function getOrders() {
  const orderRows = db.prepare('SELECT * FROM orders ORDER BY createdAt DESC').all();
  const itemRows = db.prepare('SELECT * FROM order_items ORDER BY id ASC').all();
  const itemsByOrder = {};
  for (const item of itemRows) {
    if (!itemsByOrder[item.orderId]) {
      itemsByOrder[item.orderId] = [];
    }
    itemsByOrder[item.orderId].push(item);
  }
  return orderRows.map(row => mapOrderRow(row, itemsByOrder[row.id] || []));
}

function getOrderById(id) {
  const orderRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!orderRow) return null;
  const itemRows = db.prepare('SELECT * FROM order_items WHERE orderId = ? ORDER BY id ASC').all(id);
  return mapOrderRow(orderRow, itemRows);
}

function normalizeBanglaNumbers(str) {
  const bd = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9'};
  return String(str ?? '').replace(/[০-৯]/g, d => bd[d]);
}

function createOrder(orderPayload) {
  const { customer, items, couponCode = '' } = orderPayload;

  if (!customer || !customer.name || !String(customer.name).trim()) {
    throw new Error("কাস্টমারের পূর্ণ নাম দেওয়া আবশ্যক।");
  }

  if (!customer.phone) {
    throw new Error("কাস্টমারের ফোন নম্বর দেওয়া আবশ্যক।");
  }

  const rawPhone = normalizeBanglaNumbers(customer.phone).replace(/[\s-]/g, '');
  const normalizedPhone = rawPhone.replace(/^(?:\+?88|0088)?/, '');
  if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
    throw new Error("সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)।");
  }

  if (!customer.address || !String(customer.address).trim()) {
    throw new Error("কাস্টমারের সম্পূর্ণ ডেলিভারি ঠিকানা দেওয়া আবশ্যক।");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("অর্ডারে অন্তত একটি পণ্য থাকতে হবে।");
  }
  if (items.length > 50) {
    throw new Error("একটি অর্ডারে সর্বোচ্চ ৫০টি আইটেম যোগ করা যাবে।");
  }

  let paymentMethod = 'Cash on Delivery';
  if (orderPayload.paymentMethod !== undefined && orderPayload.paymentMethod !== null && String(orderPayload.paymentMethod).trim() !== '') {
    const candidateMethod = String(orderPayload.paymentMethod).trim();
    if (!ALLOWED_PAYMENT_METHODS.includes(candidateMethod)) {
      throw new Error(`অবৈধ পেমেন্ট মেথড। অনুমোদিত পেমেন্ট মেথড: ${ALLOWED_PAYMENT_METHODS.join(', ')}`);
    }
    paymentMethod = candidateMethod;
  }

  return runTransaction(() => {
    const processedItems = [];
    const requiredStockMap = {};
    const productCache = {};
    let subtotal = 0;

    const getProdStmt = db.prepare('SELECT * FROM products WHERE id = ?');

    for (const item of items) {
      if (!item || typeof item !== 'object' || !item.productId) {
        throw new Error('অর্ডারের প্রতিটি পণ্যের সঠিক তথ্য (productId) প্রদান করা আবশ্যক।');
      }
      let product = productCache[item.productId];
      if (!product) {
        product = mapProductRow(getProdStmt.get(item.productId));
        if (!product) {
          throw new Error(`পণ্য আইডি ${item.productId} খুঁজে পাওয়া যায়নি।`);
        }
        productCache[item.productId] = product;
      }

      const rawQty = normalizeBanglaNumbers(item.quantity).trim();
      const qty = Number(rawQty);
      if (isNaN(qty) || !Number.isInteger(qty) || qty <= 0) {
        throw new Error("পণ্যের পরিমাণ অবশ্যই পূর্ণসংখ্যা (১ বা তার বেশি) হতে হবে।");
      }

      requiredStockMap[product.id] = (requiredStockMap[product.id] || 0) + qty;

      const price = getEffectivePrice(product);
      const itemTotal = price * qty;
      subtotal += itemTotal;

      processedItems.push({
        productId: product.id,
        name: product.name,
        price: price,
        size: item.size || (product.sizes && product.sizes[0]) || 'Free Size',
        color: item.color || (product.colors && product.colors[0]) || 'Standard',
        quantity: qty,
        itemTotal: itemTotal,
        image: product.image
      });
    }

    // Phase 1: Verify total required stock across all items
    for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
      const product = productCache[prodId];
      const currentStock = typeof product.stock === 'number' ? product.stock : 0;
      if (currentStock < totalNeeded) {
        throw new Error(`দুঃখিত, '${product.name}' পর্যাপ্ত স্টক নেই। বর্তমান স্টক: ${currentStock}, প্রয়োজন: ${totalNeeded}`);
      }
    }

    // Phase 2: Deduct stock atomically
    const deductStmt = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
      deductStmt.run(totalNeeded, prodId);
    }

    // Calculate discount based on valid coupon
    let discount = 0;
    let appliedCoupon = '';
    const cleanCoupon = String(couponCode || '').trim().toUpperCase();
    if (cleanCoupon === 'WINTER20') {
      discount = Math.round(subtotal * 0.20);
      appliedCoupon = 'WINTER20';
    } else if (cleanCoupon === 'WINTER10' || cleanCoupon === 'SHEET10') {
      discount = Math.round(subtotal * 0.10);
      appliedCoupon = cleanCoupon;
    } else if (cleanCoupon === 'FLAT100') {
      discount = Math.min(100, subtotal);
      appliedCoupon = 'FLAT100';
    }

    // Enforce delivery fee based on customer destination (prevents client fee tampering)
    const isDhaka = /ঢাকা|dhaka/i.test(customer.district || '');
    const fee = isDhaka ? 60 : 120;
    const total = Math.max(0, subtotal - discount + fee);

    let orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    while (db.prepare('SELECT 1 FROM orders WHERE id = ?').get(orderId)) {
      orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const newOrder = {
      id: orderId,
      customer: {
        name: String(customer.name).trim(),
        phone: normalizedPhone,
        address: String(customer.address).trim(),
        district: customer.district ? String(customer.district).trim() : 'ঢাকা (Dhaka)',
        notes: customer.notes ? String(customer.notes).trim() : ''
      },
      items: processedItems,
      subtotal,
      discount,
      couponCode: appliedCoupon,
      deliveryFee: fee,
      total,
      paymentMethod,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    insertOrderRecord(newOrder);
    return newOrder;
  });
}

function updateOrderStatus(id, newStatus) {
  const allowedStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (!allowedStatuses.includes(newStatus)) {
    throw new Error(`অবৈধ স্ট্যাটাস: ${newStatus}। অনুমোদিত স্ট্যাটাস: ${allowedStatuses.join(', ')}`);
  }

  return runTransaction(() => {
    const order = getOrderById(id);
    if (!order) return null;

    const oldStatus = order.status;
    if (oldStatus !== newStatus) {
      if (oldStatus !== 'Cancelled' && newStatus === 'Cancelled') {
        const restoreStmt = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
        for (const item of (order.items || [])) {
          const itemQty = parseInt(item.quantity, 10) || 1;
          restoreStmt.run(itemQty, item.productId);
        }
      } else if (oldStatus === 'Cancelled' && newStatus !== 'Cancelled') {
        const requiredStockMap = {};
        for (const item of (order.items || [])) {
          const itemQty = parseInt(item.quantity, 10) || 1;
          requiredStockMap[item.productId] = (requiredStockMap[item.productId] || 0) + itemQty;
        }

        const getProdStmt = db.prepare('SELECT id, name, stock FROM products WHERE id = ?');
        for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
          const product = getProdStmt.get(prodId);
          if (!product) {
            const itemInfo = (order.items || []).find(i => i.productId === prodId);
            const prodName = (itemInfo && itemInfo.name) || prodId;
            throw new Error(`অর্ডার পুনর্বহাল করা সম্ভব নয়: পণ্যটি '${prodName}' ক্যাটালগ থেকে মুছে ফেলা হয়েছে।`);
          }
          const currentStock = typeof product.stock === 'number' ? product.stock : 0;
          if (currentStock < totalNeeded) {
            throw new Error(`অর্ডার পুনর্বহাল করা সম্ভব নয়: '${product.name}' পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${currentStock}, প্রয়োজন: ${totalNeeded})।`);
          }
        }

        const deductStmt = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
        for (const [prodId, totalNeeded] of Object.entries(requiredStockMap)) {
          deductStmt.run(totalNeeded, prodId);
        }
      }
    }

    const updatedAt = new Date().toISOString();
    db.prepare('UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?').run(newStatus, updatedAt, id);

    order.status = newStatus;
    order.updatedAt = updatedAt;
    return order;
  });
}

// Dashboard Statistics
function getStats() {
  const prodStats = db.prepare(`
    SELECT
      COUNT(*) AS totalProducts,
      COALESCE(SUM(stock), 0) AS totalStockCount
    FROM products
  `).get();

  const lowStockProducts = db.prepare(`
    SELECT id, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC
  `).all().map(p => ({ id: p.id, name: p.name, stock: Number(p.stock) || 0 }));

  const orderStats = db.prepare(`
    SELECT
      COUNT(*) AS totalOrders,
      COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pendingOrders,
      COALESCE(SUM(CASE WHEN status IN ('Confirmed', 'Processing') THEN 1 ELSE 0 END), 0) AS confirmedOrders,
      COALESCE(SUM(CASE WHEN status = 'Shipped' THEN 1 ELSE 0 END), 0) AS shippedOrders,
      COALESCE(SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
      COALESCE(SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelledOrders,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total ELSE 0 END), 0) AS totalRevenue
    FROM orders
  `).get();

  return {
    totalRevenue: Number(orderStats.totalRevenue) || 0,
    totalOrders: Number(orderStats.totalOrders) || 0,
    pendingOrders: Number(orderStats.pendingOrders) || 0,
    confirmedOrders: Number(orderStats.confirmedOrders) || 0,
    shippedOrders: Number(orderStats.shippedOrders) || 0,
    deliveredOrders: Number(orderStats.deliveredOrders) || 0,
    cancelledOrders: Number(orderStats.cancelledOrders) || 0,
    totalProducts: Number(prodStats.totalProducts) || 0,
    totalStockCount: Number(prodStats.totalStockCount) || 0,
    lowStockCount: lowStockProducts.length,
    lowStockProducts
  };
}

module.exports = {
  validateProductImageSafety,
  DISALLOWED_IMAGE_KEYWORDS,
  DISALLOWED_STOCK_IDS,
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  getStats,
  resetData,
  initialProducts,
  initialOrders,
  DB_PATH,
  PRODUCTS_FILE,
  ORDERS_FILE
};
