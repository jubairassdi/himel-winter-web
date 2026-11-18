/**
 * HIMEL WINTER STORE - API SERVICE MODULE
 * Handles all backend communication cleanly with error resilience.
 */

const API_BASE = '/api';

const Api = {
  // Products
  async getProducts(params = {}) {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    if (params.sort) query.append('sort', params.sort);
    if (params.minPrice) query.append('minPrice', params.minPrice);
    if (params.maxPrice) query.append('maxPrice', params.maxPrice);
    if (params.featured) query.append('featured', params.featured);

    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`${API_BASE}/products${queryString}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পণ্য তালিকা লোড করা যায়নি।');
    return data;
  },

  async getProductById(id) {
    const res = await fetch(`${API_BASE}/products/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পণ্য পাওয়া যায়নি।');
    return data;
  },

  async createProduct(productData) {
    const res = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পণ্য সংরক্ষণ করা যায়নি।');
    return data;
  },

  async updateProduct(id, productData) {
    const res = await fetch(`${API_BASE}/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পণ্য আপডেট করা যায়নি।');
    return data;
  },

  async deleteProduct(id) {
    const res = await fetch(`${API_BASE}/products/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পণ্য ডিলিট করা যায়নি।');
    return data;
  },

  // Orders
  async getOrders() {
    const res = await fetch(`${API_BASE}/orders`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'অর্ডার লোড করা যায়নি।');
    return data;
  },

  async createOrder(orderPayload) {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'অর্ডার নিশ্চিত করা যায়নি।');
    return data;
  },

  async updateOrderStatus(orderId, status) {
    const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'স্ট্যাটাস আপডেট করা যায়নি।');
    return data;
  },

  // Stats
  async getStats() {
    const res = await fetch(`${API_BASE}/stats`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'পরিসংখ্যান পাওয়া যায়নি।');
    return data;
  }
};

window.Api = Api;
