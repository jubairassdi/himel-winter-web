const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial seed data for winter clothing
const initialProducts = [
  {
    id: "prod-1",
    name: "হিমালয়ান আল্ট্রা-ওয়ার্ম পাফার জ্যাকেট",
    nameEn: "Himalayan Ultra-Warm Puffer Jacket",
    category: "jackets",
    price: 3800,
    salePrice: 2950,
    description: "ঘন শীতে চরম উষ্ণতা প্রদানকারী প্রিমিয়াম ওয়াটারপ্রুফ পাফার জ্যাকেট। উচ্চমানের ডাউন ফিলিং, উইন্ডপ্রুফ জিপার এবং থার্মাল ইনার হুড সহ তৈরি। বাইকার ও ট্রাভেলারদের জন্য সেরা পছন্দ।",
    image: "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Black", "Navy Blue", "Olive Green"],
    stock: 25,
    rating: 4.9,
    reviewsCount: 38,
    isFeatured: true,
    badge: "Best Seller",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-2",
    name: "প্রিমিয়াম কটন ফ্লিস উইন্টার হুডি",
    nameEn: "Heavyweight Cotton Fleece Hoodie",
    category: "hoodies",
    price: 1850,
    salePrice: 1450,
    description: "৩৫০+ জিএসএম পিওর কটন ফ্লিস দিয়ে তৈরি আরামদায়ক ও স্টাইলিশ উইন্টার হুডি। ডাবল লেয়ার হুড, ড্রস্ট্রিং এবং চওড়া ক্যাঙ্গারু পকেট। ধোয়ার পরও কালার ও ফ্যাব্রিক নষ্ট হবে না।",
    image: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Jet Black", "Heather Grey", "Maroon", "Forest Green"],
    stock: 40,
    rating: 4.8,
    reviewsCount: 64,
    isFeatured: true,
    badge: "Trending",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-3",
    name: "কাশ্মীরি স্টাইল পিওর উলের শাল",
    nameEn: "Kashmiri Pattern Woolen Shawl / Chador",
    category: "shawls",
    price: 2400,
    salePrice: 1890,
    description: "ঐতিহ্যবাহী সূচিকর্ম ও প্রিমিয়াম সফট উলে তৈরি জেনুইন কাশ্মীরি স্টাইল শাল। অত্যন্ত মার্জিত এবং নারী-পুরুষ উভয়ের পরিধানযোগ্য। বিয়ে বা যে কোনো অনুষ্ঠানে আভিজাত্যের ছোঁয়া এনে দেয়।",
    image: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80",
    sizes: ["Free Size"],
    colors: ["Camel Brown", "Royal Blue", "Maroon", "Charcoal"],
    stock: 18,
    rating: 5.0,
    reviewsCount: 29,
    isFeatured: true,
    badge: "Popular",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-4",
    name: "মেরিনো উল টার্টলনেক সোয়েটার",
    nameEn: "Merino Wool Turtleneck Sweater",
    category: "sweaters",
    price: 2200,
    salePrice: 1750,
    description: "সফট ও লাইটওয়েট মেরিনো ব্লেন্ড উলের আরামদায়ক টার্টলনেক সোয়েটার। ব্লেজার বা জ্যাকেটের নিচে পরার জন্য অত্যন্ত উপযোগী। সারাদিন পরে থাকলেও বিন্দুমাত্র অস্বস্তি লাগে না।",
    image: "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL"],
    colors: ["Off White", "Black", "Burgundy"],
    stock: 30,
    rating: 4.7,
    reviewsCount: 22,
    isFeatured: true,
    badge: "New",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-5",
    name: "ক্লাসিক উইন্টার উলেন ওভারকোট",
    nameEn: "Classic Tailored Winter Wool Overcoat",
    category: "jackets",
    price: 5200,
    salePrice: 4200,
    description: "লং ফরমাল ও ক্যাজুয়াল স্টাইলের ভারী উলের ট্রেঞ্চ ওভারকোট। শীতে স্মার্ট ও এক্সিকিউটিভ লুক নিশ্চিত করে। ডিপ সাইড পকেট ও ভেতর পকেট সহ আরামদায়ক সাটিন লাইনিং।",
    image: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Charcoal Grey", "Camel", "Midnight Navy"],
    stock: 15,
    rating: 4.9,
    reviewsCount: 17,
    isFeatured: false,
    badge: "Premium",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-6",
    name: "থার্মাল বেসলেয়ার সেট (টপ + বটম)",
    nameEn: "Thermal Underwear Base Layer Set",
    category: "thermal",
    price: 1450,
    salePrice: 1100,
    description: "শরীরকে সবসময় স্বাভাবিক তাপমাত্রায় রাখার জন্য থার্মাল ইনার সেট। সফট মাইক্রোফ্লিস লাইনিং ও ব্রিদেবল স্ট্রেচ ফ্যাব্রিক। যে কোনো পোশাকের নিচে একদম স্লিম ফিট হয়ে থাকে।",
    image: "https://images.unsplash.com/photo-1516762689617-e1cffcef479d?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Dark Grey", "Black"],
    stock: 50,
    rating: 4.8,
    reviewsCount: 51,
    isFeatured: false,
    badge: "Must Have",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-7",
    name: "বম্বার জ্যাকেট উইথ ফ্লিস লাইনিং",
    nameEn: "Fleece-Lined Winter Bomber Jacket",
    category: "jackets",
    price: 3100,
    salePrice: 2450,
    description: "আরামদায়ক রিবড কলার ও কাফ সহ উইন্ডপ্রুফ নাইলন শেল এবং নরম ফ্লিস লাইনিং বম্বার জ্যাকেট। বাইকিং এবং দৈনন্দিন ব্যবহারের জন্য অতুলনীয় স্টাইল ও সুরক্ষা।",
    image: "https://images.unsplash.com/photo-1548883354-7622d03aca27?auto=format&fit=crop&w=800&q=80",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Army Green", "Black", "Navy"],
    stock: 22,
    rating: 4.6,
    reviewsCount: 19,
    isFeatured: false,
    badge: "",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-8",
    name: "নর্ডিক প্যাটার্ন নিটেড কার্ডিগান",
    nameEn: "Nordic Pattern Cable Knit Cardigan",
    category: "sweaters",
    price: 2600,
    salePrice: 2100,
    description: "হ্যান্ড-নিট ফিলিং ও প্রিমিয়াম উলের ক্যাবল নিট বোতামযুক্ত কার্ডিগান। ঠান্ডা হাওয়ায় অত্যন্ত আরামদায়ক এবং যেকোনো শার্টের সাথে দারুণ কম্বিনেশন তৈরি করে।",
    image: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL"],
    colors: ["Beige", "Navy Blue", "Rust Brown"],
    stock: 20,
    rating: 4.7,
    reviewsCount: 15,
    isFeatured: false,
    badge: "",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-9",
    name: "উইন্টার কম্বো প্যাক: বিনি টুপি + মাফলার + টাচস্ক্রিন গ্লাভস",
    nameEn: "Winter 3-in-1 Beanie, Muffler & Gloves Set",
    category: "thermal",
    price: 950,
    salePrice: 699,
    description: "একসাথে তিনটি শীতের অত্যাবশ্যকীয় এক্সেসরিজ: মোটা উলের বিনি ক্যাপ, সফট মাফলার ও মোবাইল চালানোর উপযোগী টাচস্ক্রিন গ্লাভস। শীতে কুয়াশা ও ঠান্ডার বিরুদ্ধে সম্পূর্ণ প্রোটেকশন।",
    image: "https://images.unsplash.com/photo-1514866726862-0f081731e63f?auto=format&fit=crop&w=800&q=80",
    sizes: ["Free Size"],
    colors: ["Black", "Grey", "Navy", "Coffee"],
    stock: 60,
    rating: 4.9,
    reviewsCount: 88,
    isFeatured: true,
    badge: "Hot Combo",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-10",
    name: "ওভারসাইজড ড্রপ-শোল্ডার জিপ হুডি",
    nameEn: "Oversized Drop-Shoulder Zip Hoodie",
    category: "hoodies",
    price: 2100,
    salePrice: 1650,
    description: "ট্রেন্ডি কোরিয়ান ড্রপ শোল্ডার কাট, ফুল মেটাল জিপার ও হেভিওয়েট ফ্লিস ফ্যাব্রিক। জিম, ক্যাজুয়াল আউটিং কিংবা আড্ডার জন্য বর্তমানে তরুণদের এক নম্বর চয়েজ।",
    image: "https://images.unsplash.com/photo-1509967419530-da38b4704bc6?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL"],
    colors: ["Charcoal", "Sage Green", "Coffee Brown"],
    stock: 28,
    rating: 4.8,
    reviewsCount: 34,
    isFeatured: false,
    badge: "",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-11",
    name: "প্রিমিয়াম পশমিনা উল মাফলার",
    nameEn: "Luxury Pashmina Blend Muffler",
    category: "shawls",
    price: 1200,
    salePrice: 850,
    description: "সুপার সফট ও মসৃণ টেক্সচারের আধুনিক প্রিন্ট মাফলার। স্যুট, ব্লেজার, জ্যাকেট বা কুর্তির সাথে সমানভাবে মানানসই। অত্যন্ত হালকা ও উষ্ণ।",
    image: "https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?auto=format&fit=crop&w=800&q=80",
    sizes: ["Free Size"],
    colors: ["Plaid Red", "Classic Houndstooth", "Solid Grey"],
    stock: 35,
    rating: 4.8,
    reviewsCount: 42,
    isFeatured: false,
    badge: "",
    createdAt: new Date().toISOString()
  },
  {
    id: "prod-12",
    name: "কর্ডরয় উইন্টার শার্ট জ্যাকেট (Shacket)",
    nameEn: "Heavy Corduroy Winter Shacket",
    category: "jackets",
    price: 2500,
    salePrice: 1950,
    description: "শীতের জন্য পারফেক্ট হেভি কর্ডরয় ফ্যাব্রিকের ওভারশার্ট বা শ্যাকেট। ডুয়াল ফ্ল্যাপ চেস্ট পকেট সহ আধুনিক কার্ভড হেম কাট। টি-শার্টের ওপর খুলে বা বন্ধ করে পরার চমৎকার পোশাক।",
    image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=800&q=80",
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Camel Brown", "Olive Green", "Charcoal Black"],
    stock: 19,
    rating: 4.7,
    reviewsCount: 25,
    isFeatured: false,
    badge: "",
    createdAt: new Date().toISOString()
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

function readJsonFile(filePath, defaultData) {
  try {
    if (!fs.existsSync(filePath)) {
      writeJsonFile(filePath, defaultData);
      return defaultData;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    if (!content.trim()) {
      writeJsonFile(filePath, defaultData);
      return defaultData;
    }
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return defaultData;
  }
}

function writeJsonFile(filePath, data) {
  const tempFile = `${filePath}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, filePath);
}

// Initialize files if not present
function initializeData() {
  if (!fs.existsSync(PRODUCTS_FILE)) {
    writeJsonFile(PRODUCTS_FILE, initialProducts);
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    writeJsonFile(ORDERS_FILE, initialOrders);
  }
}

initializeData();

// Products functions
function getProducts(filters = {}) {
  let products = readJsonFile(PRODUCTS_FILE, initialProducts);

  if (filters.category && filters.category !== 'all') {
    products = products.filter(p => p.category.toLowerCase() === filters.category.toLowerCase());
  }

  if (filters.search) {
    const s = filters.search.toLowerCase().trim();
    products = products.filter(p => 
      (p.name && p.name.toLowerCase().includes(s)) ||
      (p.nameEn && p.nameEn.toLowerCase().includes(s)) ||
      (p.description && p.description.toLowerCase().includes(s)) ||
      (p.category && p.category.toLowerCase().includes(s))
    );
  }

  if (filters.featured === 'true' || filters.featured === true) {
    products = products.filter(p => p.isFeatured === true);
  }

  if (filters.minPrice) {
    const min = parseFloat(filters.minPrice);
    if (!isNaN(min)) {
      products = products.filter(p => (p.salePrice || p.price) >= min);
    }
  }

  if (filters.maxPrice) {
    const max = parseFloat(filters.maxPrice);
    if (!isNaN(max)) {
      products = products.filter(p => (p.salePrice || p.price) <= max);
    }
  }

  if (filters.sort) {
    if (filters.sort === 'price-asc') {
      products.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
    } else if (filters.sort === 'price-desc') {
      products.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
    } else if (filters.sort === 'rating') {
      products.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (filters.sort === 'newest') {
      products.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
  }

  return products;
}

function getProductById(id) {
  const products = readJsonFile(PRODUCTS_FILE, initialProducts);
  return products.find(p => p.id === id) || null;
}

function createProduct(productData) {
  const products = readJsonFile(PRODUCTS_FILE, initialProducts);
  const newId = `prod-${Date.now()}`;
  const newProduct = {
    id: newId,
    name: productData.name ? String(productData.name).trim() : 'নতুন শীতবস্ত্র',
    nameEn: productData.nameEn ? String(productData.nameEn).trim() : '',
    category: productData.category ? String(productData.category).trim() : 'jackets',
    price: Math.max(0, parseFloat(productData.price) || 0),
    salePrice: productData.salePrice ? Math.max(0, parseFloat(productData.salePrice)) : (parseFloat(productData.price) || 0),
    description: productData.description ? String(productData.description).trim() : '',
    image: productData.image && productData.image.trim() ? productData.image.trim() : 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=800&q=80',
    sizes: Array.isArray(productData.sizes) && productData.sizes.length > 0 ? productData.sizes : ["M", "L", "XL"],
    colors: Array.isArray(productData.colors) && productData.colors.length > 0 ? productData.colors : ["Standard"],
    stock: Math.max(0, parseInt(productData.stock, 10) || 0),
    rating: parseFloat(productData.rating) || 5.0,
    reviewsCount: parseInt(productData.reviewsCount, 10) || 0,
    isFeatured: Boolean(productData.isFeatured),
    badge: productData.badge ? String(productData.badge).trim() : '',
    createdAt: new Date().toISOString()
  };

  products.unshift(newProduct);
  writeJsonFile(PRODUCTS_FILE, products);
  return newProduct;
}

function updateProduct(id, updateData) {
  const products = readJsonFile(PRODUCTS_FILE, initialProducts);
  const index = products.findIndex(p => p.id === id);
  if (index === -1) return null;

  const current = products[index];
  const updated = {
    ...current,
    name: updateData.name !== undefined ? String(updateData.name).trim() : current.name,
    nameEn: updateData.nameEn !== undefined ? String(updateData.nameEn).trim() : current.nameEn,
    category: updateData.category !== undefined ? String(updateData.category).trim() : current.category,
    price: updateData.price !== undefined ? Math.max(0, parseFloat(updateData.price) || 0) : current.price,
    salePrice: updateData.salePrice !== undefined ? Math.max(0, parseFloat(updateData.salePrice) || 0) : current.salePrice,
    description: updateData.description !== undefined ? String(updateData.description).trim() : current.description,
    image: updateData.image !== undefined && updateData.image.trim() ? updateData.image.trim() : current.image,
    sizes: Array.isArray(updateData.sizes) ? updateData.sizes : current.sizes,
    colors: Array.isArray(updateData.colors) ? updateData.colors : current.colors,
    stock: updateData.stock !== undefined ? Math.max(0, parseInt(updateData.stock, 10) || 0) : current.stock,
    rating: updateData.rating !== undefined ? parseFloat(updateData.rating) || current.rating : current.rating,
    reviewsCount: updateData.reviewsCount !== undefined ? parseInt(updateData.reviewsCount, 10) || current.reviewsCount : current.reviewsCount,
    isFeatured: updateData.isFeatured !== undefined ? Boolean(updateData.isFeatured) : current.isFeatured,
    badge: updateData.badge !== undefined ? String(updateData.badge).trim() : current.badge,
    updatedAt: new Date().toISOString()
  };

  products[index] = updated;
  writeJsonFile(PRODUCTS_FILE, products);
  return updated;
}

function deleteProduct(id) {
  const products = readJsonFile(PRODUCTS_FILE, initialProducts);
  const index = products.findIndex(p => p.id === id);
  if (index === -1) return false;

  products.splice(index, 1);
  writeJsonFile(PRODUCTS_FILE, products);
  return true;
}

// Orders functions
function getOrders() {
  const orders = readJsonFile(ORDERS_FILE, initialOrders);
  // Sort newest first
  return orders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

function getOrderById(id) {
  const orders = readJsonFile(ORDERS_FILE, initialOrders);
  return orders.find(o => o.id === id) || null;
}

function createOrder(orderPayload) {
  const { customer, items, deliveryFee = 60, couponCode = '' } = orderPayload;

  if (!customer || !customer.name || !customer.phone || !customer.address) {
    throw new Error("কাস্টমারের নাম, ফোন নম্বর এবং সম্পূর্ণ ঠিকানা দেওয়া আবশ্যক।");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("অর্ডারে অন্তত একটি পণ্য থাকতে হবে।");
  }

  const products = readJsonFile(PRODUCTS_FILE, initialProducts);

  // Validate items and check stock
  const processedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) {
      throw new Error(`পণ্য আইডি ${item.productId} খুঁজে পাওয়া যায়নি।`);
    }

    const qty = parseInt(item.quantity, 10) || 1;
    if (qty <= 0) {
      throw new Error("পণ্যের পরিমাণ অবশ্যই ১ বা তার বেশি হতে হবে।");
    }

    if (product.stock < qty) {
      throw new Error(`দুঃখিত, '${product.name}' পর্যাপ্ত স্টক নেই। বর্তমান স্টক: ${product.stock}`);
    }

    const price = product.salePrice || product.price;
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

    // Deduct stock
    product.stock -= qty;
  }

  // Calculate discount based on valid coupon
  let discount = 0;
  const cleanCoupon = String(couponCode || '').trim().toUpperCase();
  if (cleanCoupon === 'WINTER20') {
    discount = Math.round(subtotal * 0.20);
  } else if (cleanCoupon === 'WINTER10' || cleanCoupon === 'SHEET10') {
    discount = Math.round(subtotal * 0.10);
  } else if (cleanCoupon === 'FLAT100') {
    discount = Math.min(100, subtotal);
  }

  const fee = parseFloat(deliveryFee) || 0;
  const total = Math.max(0, subtotal - discount + fee);

  const orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const newOrder = {
    id: orderId,
    customer: {
      name: String(customer.name).trim(),
      phone: String(customer.phone).trim(),
      address: String(customer.address).trim(),
      district: customer.district ? String(customer.district).trim() : 'ঢাকা (Dhaka)',
      notes: customer.notes ? String(customer.notes).trim() : ''
    },
    items: processedItems,
    subtotal,
    discount,
    couponCode: cleanCoupon,
    deliveryFee: fee,
    total,
    paymentMethod: orderPayload.paymentMethod || 'Cash on Delivery',
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  // Save updated products stock
  writeJsonFile(PRODUCTS_FILE, products);

  // Save new order
  const orders = readJsonFile(ORDERS_FILE, initialOrders);
  orders.unshift(newOrder);
  writeJsonFile(ORDERS_FILE, orders);

  return newOrder;
}

function updateOrderStatus(id, newStatus) {
  const allowedStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (!allowedStatuses.includes(newStatus)) {
    throw new Error(`অবৈধ স্ট্যাটাস: ${newStatus}। অনুমোদিত স্ট্যাটাস: ${allowedStatuses.join(', ')}`);
  }

  const orders = readJsonFile(ORDERS_FILE, initialOrders);
  const order = orders.find(o => o.id === id);
  if (!order) return null;

  order.status = newStatus;
  order.updatedAt = new Date().toISOString();
  writeJsonFile(ORDERS_FILE, orders);
  return order;
}

// Dashboard Statistics
function getStats() {
  const products = readJsonFile(PRODUCTS_FILE, initialProducts);
  const orders = readJsonFile(ORDERS_FILE, initialOrders);

  const totalProducts = products.length;
  const lowStockProducts = products.filter(p => p.stock <= 5);
  const totalStockCount = products.reduce((sum, p) => sum + (p.stock || 0), 0);

  const totalOrders = orders.length;
  const pendingOrders = orders.filter(o => o.status === 'Pending').length;
  const deliveredOrders = orders.filter(o => o.status === 'Delivered').length;
  const confirmedOrders = orders.filter(o => o.status === 'Confirmed' || o.status === 'Processing').length;
  const shippedOrders = orders.filter(o => o.status === 'Shipped').length;
  const cancelledOrders = orders.filter(o => o.status === 'Cancelled').length;

  const totalRevenue = orders
    .filter(o => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  return {
    totalRevenue,
    totalOrders,
    pendingOrders,
    confirmedOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    totalProducts,
    totalStockCount,
    lowStockCount: lowStockProducts.length,
    lowStockProducts: lowStockProducts.map(p => ({ id: p.id, name: p.name, stock: p.stock }))
  };
}

module.exports = {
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
  PRODUCTS_FILE,
  ORDERS_FILE
};
