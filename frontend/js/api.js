/* ── API Client ──────────────────────────────────────────── */
const API_BASE = "/api";

const api = {
  async request(method, path, body) {
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${path}`, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  },

  get: (path) => api.request("GET", path),
  post: (path, body) => api.request("POST", path, body),
  put: (path, body) => api.request("PUT", path, body),
  delete: (path) => api.request("DELETE", path),

  // Products
  products: {
    list: (q = "") => api.get(`/products${q}`),
    get: (id) => api.get(`/products/${id}`),
    create: (data) => api.post("/products", data),
    update: (id, d) => api.put(`/products/${id}`, d),
    delete: (id) => api.delete(`/products/${id}`),
    categories: () => api.get("/products/categories"),
  },

  // Suppliers
  suppliers: {
    list: (q = "") => api.get(`/suppliers${q}`),
    get: (id) => api.get(`/suppliers/${id}`),
    create: (data) => api.post("/suppliers", data),
    update: (id, d) => api.put(`/suppliers/${id}`, d),
    delete: (id) => api.delete(`/suppliers/${id}`),
  },

  // Customers
  customers: {
    list: (q = "") => api.get(`/customers${q}`),
    get: (id) => api.get(`/customers/${id}`),
    create: (data) => api.post("/customers", data),
    update: (id, d) => api.put(`/customers/${id}`, d),
    delete: (id) => api.delete(`/customers/${id}`),
  },

  // Stock
  stock: {
    list: (q = "") => api.get(`/stock${q}`),
    warehouses: () => api.get("/warehouses"),
  },

  // Orders
  orders: {
    list: (q = "") => api.get(`/orders${q}`),
    get: (id) => api.get(`/orders/${id}`),
    create: (data) => api.post("/orders", data),
    complete: (id) => api.post(`/orders/${id}/complete`, {}),
    cancel: (id) => api.post(`/orders/${id}/cancel`, {}),
  },

  // Transactions
  transactions: {
    list: (q = "") => api.get(`/transactions${q}`),
  },

  // Health
  health: () => api.get("/health"),
};
