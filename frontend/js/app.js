/* ═══════════════════════════════════════════════════════════
   АРМ Склада — Main Application
═══════════════════════════════════════════════════════════ */

// ── State ──────────────────────────────────────────────────
let allProducts = [];
let allWarehouses = [];
let orderItems = { incoming: [], outgoing: [] };
let txPage = 0;
const TX_LIMIT = 50;

// ── Router ─────────────────────────────────────────────────
function navigate(page) {
  qsa(".page").forEach((p) => p.classList.remove("active"));
  qsa(".nav-item").forEach((n) => n.classList.remove("active"));

  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add("active");

  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add("active");

  // Update page title
  const titles = {
    dashboard: "Дашборд",
    stock: "Остатки на складе",
    products: "Товары",
    incoming: "Поступление",
    outgoing: "Отгрузка",
    orders: "Заказы",
    transactions: "Транзакции",
    suppliers: "Поставщики",
    customers: "Клиенты",
  };
  const pageTitleEl = document.getElementById("pageTitle");
  if (pageTitleEl) pageTitleEl.textContent = titles[page] || "АРМ Склада";

  // Load data for the page
  const loaders = {
    dashboard: loadDashboard,
    stock: loadStock,
    products: loadProducts,
    incoming: initIncoming,
    outgoing: initOutgoing,
    orders: loadOrders,
    transactions: loadTransactions,
    suppliers: loadSuppliers,
    customers: loadCustomers,
  };
  loaders[page]?.();
}

// ── Init ───────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  // Date in header
  document.getElementById("currentDate").textContent =
    new Date().toLocaleDateString("ru-RU", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  // Nav listeners
  qsa(".nav-item").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.dataset.page);
    });
  });

  // Menu button for mobile
  const menuBtn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");
  menuBtn?.addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Close sidebar on outside click (mobile)
  document.addEventListener("click", (e) => {
    if (
      window.innerWidth <= 768 &&
      !sidebar.contains(e.target) &&
      !menuBtn.contains(e.target)
    ) {
      sidebar.classList.remove("open");
    }
  });

  // Preload shared data
  try {
    const [prodRes, whRes] = await Promise.all([
      api.products.list(),
      api.stock.warehouses(),
    ]);
    allProducts = prodRes.data;
    allWarehouses = whRes.data;
  } catch {}

  // Check DB health
  checkHealth();
  setInterval(checkHealth, 30000);

  navigate("dashboard");
});

async function checkHealth() {
  try {
    await api.health();
    document.getElementById("dbStatus").className = "status-dot ok";
    document.getElementById("dbStatusText").textContent = "БД подключена";
  } catch {
    document.getElementById("dbStatus").className = "status-dot error";
    document.getElementById("dbStatusText").textContent = "Нет связи с БД";
  }
}

// ═══════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const [stockRes, txRes, ordersRes] = await Promise.all([
      api.stock.list(),
      api.transactions.list("?limit=8&offset=0"),
      api.orders.list(),
    ]);

    const stock = stockRes.data;
    const orders = ordersRes.data;

    const totalPositions = stock.length;
    const totalValue = stock.reduce(
      (s, r) => s + parseFloat(r.quantity) * parseFloat(r.price),
      0,
    );
    const todayOrders = orders.filter((o) => {
      const d = new Date(o.created_at);
      const now = new Date();
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }).length;
    const lowStockCount = stock.filter(
      (s) => parseFloat(s.quantity) < 10,
    ).length;

    document.getElementById("dashStats").innerHTML = `
      <div class="stat-card s-amber">
        <div class="stat-label">Позиций на складе</div>
        <div class="stat-value">${totalPositions}</div>
        <div class="stat-sub">по всем складам</div>
      </div>
      <div class="stat-card s-blue">
        <div class="stat-label">Стоимость остатков</div>
        <div class="stat-value" style="font-size:22px">${fmt.num(totalValue)} ₸</div>
        <div class="stat-sub">по закупочным ценам</div>
      </div>
      <div class="stat-card s-green">
        <div class="stat-label">Документов сегодня</div>
        <div class="stat-value">${todayOrders}</div>
        <div class="stat-sub">приходов + расходов</div>
      </div>
      <div class="stat-card s-red">
        <div class="stat-label">Критические остатки</div>
        <div class="stat-value">${lowStockCount}</div>
        <div class="stat-sub">позиций < 10 единиц</div>
      </div>`;

    // Recent transactions
    const txHtml =
      txRes.data.length === 0
        ? '<p class="text-dim" style="text-align:center;padding:20px">Нет операций</p>'
        : txRes.data
            .map(
              (t) => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
          ${badge(t.type)}
          <span style="flex:1;font-size:13px">${t.product_name}</span>
          <span class="text-mono" style="font-size:12px;color:${parseFloat(t.quantity) >= 0 ? "var(--green)" : "var(--red)"}">
            ${parseFloat(t.quantity) >= 0 ? "+" : ""}${fmt.num(t.quantity, 0)} ${t.unit}
          </span>
          <span class="text-dim">${fmt.date(t.created_at)}</span>
        </div>`,
            )
            .join("");
    document.getElementById("dashRecentTx").innerHTML = txHtml;

    // Low stock
    const low = stock.filter((s) => parseFloat(s.quantity) < 10).slice(0, 8);
    const lowHtml =
      low.length === 0
        ? '<p class="text-dim" style="text-align:center;padding:20px">Критических остатков нет ✓</p>'
        : low
            .map(
              (s) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
          <span style="font-size:13px">${s.product_name}</span>
          <span class="badge ${parseFloat(s.quantity) === 0 ? "badge-red" : "badge-amber"}">
            ${fmt.num(s.quantity, 0)} ${s.unit}
          </span>
        </div>`,
            )
            .join("");
    document.getElementById("dashLowStock").innerHTML = lowHtml;
  } catch (err) {
    toast("error", "Ошибка загрузки дашборда", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// STOCK
// ═══════════════════════════════════════════════════════════
async function loadStock() {
  const wSelect = document.getElementById("stockWarehouseFilter");
  if (wSelect.options.length <= 1) {
    allWarehouses.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w.id;
      opt.textContent = w.name;
      wSelect.appendChild(opt);
    });
  }

  const warehouse_id = wSelect.value;
  const low_stock = document.getElementById("stockLowFilter").checked;
  const search = document.getElementById("stockSearch").value.trim();

  const tbody = document.getElementById("stockBody");
  tbody.innerHTML =
    '<tr><td colspan="7" class="empty"><div class="loading-spinner"></div></td></tr>';

  try {
    const q = buildQuery({ warehouse_id, low_stock: low_stock || "", search });
    const { data } = await api.stock.list(q);

    // Client-side search filter
    const filtered = search
      ? data.filter(
          (r) =>
            r.product_name.toLowerCase().includes(search.toLowerCase()) ||
            r.sku.toLowerCase().includes(search.toLowerCase()),
        )
      : data;

    tbody.innerHTML =
      filtered.length === 0
        ? emptyRow(7)
        : filtered
            .map((r) => {
              const qty = parseFloat(r.quantity);
              const qClass =
                qty === 0
                  ? "badge-red"
                  : qty < 10
                    ? "badge-amber"
                    : "badge-green";
              return `<tr>
        <td class="text-mono" style="font-size:12px">${r.sku}</td>
        <td>${r.product_name}</td>
        <td>${r.warehouse_name}</td>
        <td class="num"><span class="badge ${qClass}">${fmt.num(qty, 0)}</span></td>
        <td>${r.unit}</td>
        <td class="num text-mono">${fmt.num(qty * parseFloat(r.price))}</td>
        <td class="text-dim">${fmt.date(r.updated_at)}</td>
      </tr>`;
            })
            .join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

document
  .getElementById("stockWarehouseFilter")
  ?.addEventListener("change", loadStock);
document
  .getElementById("stockLowFilter")
  ?.addEventListener("change", loadStock);
document
  .getElementById("stockSearch")
  ?.addEventListener("input", debounce(loadStock, 350));

// ═══════════════════════════════════════════════════════════
// PRODUCTS
// ═══════════════════════════════════════════════════════════
async function loadProducts() {
  const search = document.getElementById("productSearch").value.trim();
  const tbody = document.getElementById("productsBody");
  try {
    const q = buildQuery({ search });
    const { data } = await api.products.list(q);
    allProducts = data;
    tbody.innerHTML =
      data.length === 0
        ? emptyRow(7)
        : data
            .map(
              (p) => `
      <tr>
        <td class="text-mono" style="font-size:12px">${p.sku}</td>
        <td><strong>${p.name}</strong></td>
        <td>${p.category_name || "—"}</td>
        <td>${p.unit}</td>
        <td class="num text-mono">${fmt.num(p.price)}</td>
        <td>${badge(String(p.is_active))}</td>
        <td>
          <button class="btn btn-sm" onclick="openProductModal(${p.id})">Изм.</button>
          <button class="btn btn-sm btn-danger" onclick="deleteProduct(${p.id}, '${p.name.replace(/'/g, "\\'")}')">Удал.</button>
        </td>
      </tr>`,
            )
            .join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

document
  .getElementById("productSearch")
  ?.addEventListener("input", debounce(loadProducts, 350));

async function openProductModal(id = null) {
  const isEdit = id !== null;
  let product = {};
  if (isEdit) {
    try {
      product = (await api.products.get(id)).data;
    } catch (e) {
      toast("error", e.message);
      return;
    }
  }

  const { data: categories } = await api.products.categories();
  const catOptions =
    `<option value="">— Без категории —</option>` +
    optionsList(categories, "id", "name", product.category_id);

  showModal(
    isEdit ? "Редактировать товар" : "Новый товар",
    `<div class="form-grid2">
      <div class="form-group">
        <label class="label">Артикул <span class="req">*</span></label>
        <input class="input" id="p-sku" value="${product.sku || ""}" required>
      </div>
      <div class="form-group full">
        <label class="label">Наименование <span class="req">*</span></label>
        <input class="input" id="p-name" value="${product.name || ""}" required>
      </div>
      <div class="form-group">
        <label class="label">Категория</label>
        <select class="select" id="p-category">${catOptions}</select>
      </div>
      <div class="form-group">
        <label class="label">Единица измерения</label>
        <input class="input" id="p-unit" value="${product.unit || "шт"}">
      </div>
      <div class="form-group">
        <label class="label">Цена</label>
        <input class="input" type="number" step="0.01" id="p-price" value="${product.price || 0}">
      </div>
      ${
        isEdit
          ? `<div class="form-group">
        <label class="label">Статус</label>
        <select class="select" id="p-active">
          <option value="true"  ${product.is_active ? "selected" : ""}>Активен</option>
          <option value="false" ${!product.is_active ? "selected" : ""}>Неактивен</option>
        </select>
      </div>`
          : ""
      }
      <div class="form-group full">
        <label class="label">Описание</label>
        <input class="input" id="p-desc" value="${product.description || ""}">
      </div>
    </div>`,
    `<button class="btn" onclick="closeModal()">Отмена</button>
     <button class="btn btn-primary" onclick="saveProduct(${id})">Сохранить</button>`,
  );
}

async function saveProduct(id) {
  const data = {
    sku: qs("#p-sku").value.trim(),
    name: qs("#p-name").value.trim(),
    category_id: qs("#p-category").value || null,
    unit: qs("#p-unit").value.trim(),
    price: parseFloat(qs("#p-price").value) || 0,
    description: qs("#p-desc").value.trim() || null,
  };
  if (id) data.is_active = qs("#p-active").value === "true";

  if (!data.sku || !data.name) {
    toast("error", "Заполните обязательные поля");
    return;
  }

  try {
    if (id) {
      await api.products.update(id, data);
      toast("success", "Товар обновлён");
    } else {
      await api.products.create(data);
      toast("success", "Товар добавлен");
    }
    closeModal();
    loadProducts();
    // Reload shared products
    allProducts = (await api.products.list()).data;
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

async function deleteProduct(id, name) {
  if (!confirm(`Удалить товар "${name}"?`)) return;
  try {
    await api.products.delete(id);
    toast("success", "Товар удалён");
    loadProducts();
  } catch (err) {
    toast("error", "Нельзя удалить", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// ORDER FORMS (INCOMING / OUTGOING)
// ═══════════════════════════════════════════════════════════
async function initIncoming() {
  orderItems.incoming = [];
  await Promise.all([
    populateSuppliers("inc-supplier"),
    populateWarehouses(["inc-warehouse"]),
  ]);
  renderOrderItems("incoming");
}

async function initOutgoing() {
  orderItems.outgoing = [];
  await Promise.all([
    populateCustomers("out-customer"),
    populateWarehouses(["out-warehouse"]),
  ]);
  renderOrderItems("outgoing");
}

function addOrderItem(type) {
  orderItems[type].push({ product_id: "", quantity: 1, price: 0, unit: "" });
  renderOrderItems(type);
}

function removeOrderItem(type, idx) {
  orderItems[type].splice(idx, 1);
  renderOrderItems(type);
}

function renderOrderItems(type) {
  const tbody = document.getElementById(`${type}-items`);
  const productOptions =
    `<option value="">— Выберите товар —</option>` +
    allProducts
      .filter((p) => p.is_active)
      .map(
        (p) =>
          `<option value="${p.id}" data-price="${p.price}" data-unit="${p.unit}">${p.sku} — ${p.name}</option>`,
      )
      .join("");

  tbody.innerHTML =
    orderItems[type].length === 0
      ? emptyRow(6, "Добавьте позиции")
      : orderItems[type]
          .map(
            (item, i) => `
      <tr class="item-row">
        <td style="min-width:280px">
          <select class="select" onchange="onItemProductChange('${type}',${i},this)">${productOptions.replace(`value="${item.product_id}"`, `value="${item.product_id}" selected`)}</select>
        </td>
        <td style="width:100px">
          <input class="input" type="number" step="0.001" min="0.001" value="${item.quantity}"
            oninput="onItemChange('${type}',${i},'quantity',this.value)">
        </td>
        <td style="width:60px">${item.unit || "—"}</td>
        <td style="width:120px">
          <input class="input" type="number" step="0.01" min="0" value="${item.price}"
            oninput="onItemChange('${type}',${i},'price',this.value)">
        </td>
        <td class="num text-mono">${fmt.num(item.quantity * item.price)}</td>
        <td><button class="btn btn-sm btn-danger btn-icon" onclick="removeOrderItem('${type}',${i})">✕</button></td>
      </tr>`,
          )
          .join("");

  updateOrderTotal(type);
}

function onItemProductChange(type, idx, sel) {
  const opt = sel.options[sel.selectedIndex];
  const pid = sel.value;
  const price = parseFloat(opt.dataset.price) || 0;
  const unit = opt.dataset.unit || "";
  orderItems[type][idx] = {
    ...orderItems[type][idx],
    product_id: pid,
    price,
    unit,
  };
  renderOrderItems(type);
}

function onItemChange(type, idx, field, val) {
  orderItems[type][idx][field] = parseFloat(val) || 0;
  updateOrderTotal(type);
}

function updateOrderTotal(type) {
  const total = orderItems[type].reduce((s, i) => s + i.quantity * i.price, 0);
  document.getElementById(`${type}-total`).textContent = fmt.num(total);
}

async function submitOrder(type) {
  const items = orderItems[type].filter((i) => i.product_id);
  if (items.length === 0) {
    toast("error", "Добавьте хотя бы одну позицию");
    return;
  }

  const prefix = type === "incoming" ? "inc" : "out";
  const warehouseId = document.getElementById(`${prefix}-warehouse`).value;
  const notesVal = document.getElementById(`${prefix}-notes`).value;

  if (!warehouseId) {
    toast("error", "Выберите склад");
    return;
  }

  const body = {
    type,
    warehouse_id: warehouseId,
    notes: notesVal || null,
    items: items.map((i) => ({
      product_id: i.product_id,
      quantity: i.quantity,
      price: i.price,
    })),
    created_by: "warehouse_worker",
  };

  if (type === "incoming") {
    const supplierId = document.getElementById("inc-supplier").value;
    if (!supplierId) {
      toast("error", "Выберите поставщика");
      return;
    }
    body.supplier_id = supplierId;
  } else {
    const customerId = document.getElementById("out-customer").value;
    if (!customerId) {
      toast("error", "Выберите клиента");
      return;
    }
    body.customer_id = customerId;
  }

  try {
    const { data: order } = await api.orders.create(body);
    const { data: completed } = await api.orders.complete(order.id);
    toast(
      "success",
      `Документ ${completed.order_number} проведён`,
      `Позиций: ${completed.items.length}, Сумма: ${fmt.num(completed.total_amount)}`,
    );

    // Reset form
    orderItems[type] = [];
    if (type === "incoming") initIncoming();
    else initOutgoing();

    // Refresh shared products/stock
    allProducts = (await api.products.list()).data;
  } catch (err) {
    toast("error", "Ошибка проведения", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// ORDERS LIST
// ═══════════════════════════════════════════════════════════
async function loadOrders() {
  const tbody = document.getElementById("ordersBody");
  const type = document.getElementById("ordersTypeFilter").value;
  const status = document.getElementById("ordersStatusFilter").value;
  const date_from = document.getElementById("ordersDateFrom").value;
  const date_to = document.getElementById("ordersDateTo").value;

  tbody.innerHTML = `<tr><td colspan="8" class="empty"><div class="loading-spinner"></div></td></tr>`;

  try {
    const q = buildQuery({ type, status, date_from, date_to });
    const { data } = await api.orders.list(q);

    tbody.innerHTML =
      data.length === 0
        ? emptyRow(8)
        : data
            .map(
              (o) => `
      <tr>
        <td class="text-mono" style="font-size:12px">${o.order_number}</td>
        <td>${badge(o.type)}</td>
        <td>${badge(o.status)}</td>
        <td>${o.warehouse_name}</td>
        <td>${o.supplier_name || o.customer_name || "—"}</td>
        <td class="num text-mono">${fmt.num(o.total_amount)}</td>
        <td class="text-dim">${fmt.date(o.created_at)}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm" onclick="viewOrder(${o.id})">Просмотр</button>
          ${
            o.status === "draft"
              ? `
            <button class="btn btn-sm btn-primary" onclick="completeOrder(${o.id})">Провести</button>
            <button class="btn btn-sm btn-danger" onclick="cancelOrder(${o.id})">Отменить</button>
          `
              : ""
          }
        </td>
      </tr>`,
            )
            .join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

["ordersTypeFilter", "ordersStatusFilter"].forEach((id) =>
  document.getElementById(id)?.addEventListener("change", loadOrders),
);

async function viewOrder(id) {
  try {
    const { data: o } = await api.orders.get(id);
    showModal(
      `Документ ${o.order_number}`,
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;font-size:13px">
        <div><span class="text-dim">Тип: </span>${badge(o.type)}</div>
        <div><span class="text-dim">Статус: </span>${badge(o.status)}</div>
        <div><span class="text-dim">Склад: </span>${o.warehouse_name}</div>
        <div><span class="text-dim">Контрагент: </span>${o.supplier_name || o.customer_name || "—"}</div>
        <div><span class="text-dim">Дата: </span>${fmt.date(o.created_at)}</div>
        <div><span class="text-dim">Сумма: </span><strong>${fmt.num(o.total_amount)}</strong></div>
        ${o.notes ? `<div style="grid-column:1/-1"><span class="text-dim">Примечание: </span>${o.notes}</div>` : ""}
      </div>
      <table class="detail-items-table">
        <thead><tr><th>Товар</th><th>Арт.</th><th>Кол-во</th><th>Ед.</th><th>Цена</th><th>Сумма</th></tr></thead>
        <tbody>${o.items
          .map(
            (i) => `
          <tr>
            <td>${i.product_name}</td>
            <td class="text-mono">${i.sku}</td>
            <td class="text-mono">${fmt.num(i.quantity, 3)}</td>
            <td>${i.unit}</td>
            <td class="text-mono">${fmt.num(i.price)}</td>
            <td class="text-mono">${fmt.num(i.amount)}</td>
          </tr>`,
          )
          .join("")}
        </tbody>
      </table>`,
      `<button class="btn" onclick="closeModal()">Закрыть</button>`,
    );
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

async function completeOrder(id) {
  try {
    const { data } = await api.orders.complete(id);
    toast("success", `Документ ${data.order_number} проведён`);
    loadOrders();
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

async function cancelOrder(id) {
  if (!confirm("Отменить документ?")) return;
  try {
    await api.orders.cancel(id);
    toast("info", "Документ отменён");
    loadOrders();
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// TRANSACTIONS
// ═══════════════════════════════════════════════════════════
async function loadTransactions(page = 0) {
  txPage = page;
  const tbody = document.getElementById("txBody");
  const type = document.getElementById("txTypeFilter").value;
  const warehouse_id = document.getElementById("txWarehouseFilter").value;
  const date_from = document.getElementById("txDateFrom").value;
  const date_to = document.getElementById("txDateTo").value;

  // Populate warehouse filter
  const wSelect = document.getElementById("txWarehouseFilter");
  if (wSelect.options.length <= 1) {
    allWarehouses.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w.id;
      opt.textContent = w.name;
      wSelect.appendChild(opt);
    });
  }

  tbody.innerHTML = `<tr><td colspan="9" class="empty"><div class="loading-spinner"></div></td></tr>`;

  try {
    const q = buildQuery({
      type,
      warehouse_id,
      date_from,
      date_to,
      limit: TX_LIMIT,
      offset: page * TX_LIMIT,
    });
    const { data, total } = await api.transactions.list(q);

    tbody.innerHTML =
      data.length === 0
        ? emptyRow(9)
        : data
            .map((t) => {
              const qty = parseFloat(t.quantity);
              const cls = qty >= 0 ? "positive" : "negative";
              return `<tr>
        <td class="text-mono text-dim" style="font-size:12px;white-space:nowrap">${fmt.date(t.created_at)}</td>
        <td>${badge(t.type)}</td>
        <td><strong>${t.product_name}</strong><br><span class="text-dim text-mono">${t.sku}</span></td>
        <td>${t.warehouse_name}</td>
        <td class="num text-mono">${fmt.num(t.quantity_before, 3)}</td>
        <td class="num text-mono qty-change ${cls}">${qty >= 0 ? "+" : ""}${fmt.num(qty, 3)}</td>
        <td class="num text-mono">${fmt.num(t.quantity_after, 3)}</td>
        <td class="num text-mono">${fmt.num(t.amount)}</td>
        <td class="text-mono text-dim" style="font-size:11px">${t.order_number || "—"}</td>
      </tr>`;
            })
            .join("");

    // Pagination
    const pages = Math.ceil(total / TX_LIMIT);
    const pag = document.getElementById("txPagination");
    if (pages <= 1) {
      pag.innerHTML = "";
      return;
    }
    pag.innerHTML = [
      `<button class="btn btn-sm" onclick="loadTransactions(${page - 1})" ${page === 0 ? "disabled" : ""}>← Пред</button>`,
      `<span style="color:var(--text-3);font-size:12px">Стр. ${page + 1} из ${pages} (всего ${total})</span>`,
      `<button class="btn btn-sm" onclick="loadTransactions(${page + 1})" ${page >= pages - 1 ? "disabled" : ""}>След →</button>`,
    ].join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

// ═══════════════════════════════════════════════════════════
// SUPPLIERS
// ═══════════════════════════════════════════════════════════
async function loadSuppliers() {
  const search = document.getElementById("supplierSearch").value.trim();
  const tbody = document.getElementById("suppliersBody");
  try {
    const { data } = await api.suppliers.list(buildQuery({ search }));
    tbody.innerHTML =
      data.length === 0
        ? emptyRow(7)
        : data
            .map(
              (s) => `
      <tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.contact_name || "—"}</td>
        <td>${s.phone || "—"}</td>
        <td>${s.email || "—"}</td>
        <td class="text-mono">${s.inn || "—"}</td>
        <td>${badge(String(s.is_active))}</td>
        <td>
          <button class="btn btn-sm" onclick="openCounterpartyModal('supplier', ${s.id})">Изм.</button>
          <button class="btn btn-sm btn-danger" onclick="deleteCounterparty('supplier', ${s.id}, '${s.name.replace(/'/g, "\\'")}')">Удал.</button>
        </td>
      </tr>`,
            )
            .join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

document
  .getElementById("supplierSearch")
  ?.addEventListener("input", debounce(loadSuppliers, 350));

// ═══════════════════════════════════════════════════════════
// CUSTOMERS
// ═══════════════════════════════════════════════════════════
async function loadCustomers() {
  const search = document.getElementById("customerSearch").value.trim();
  const tbody = document.getElementById("customersBody");
  try {
    const { data } = await api.customers.list(buildQuery({ search }));
    tbody.innerHTML =
      data.length === 0
        ? emptyRow(7)
        : data
            .map(
              (c) => `
      <tr>
        <td><strong>${c.name}</strong></td>
        <td>${c.contact_name || "—"}</td>
        <td>${c.phone || "—"}</td>
        <td>${c.email || "—"}</td>
        <td class="text-mono">${c.inn || "—"}</td>
        <td>${badge(String(c.is_active))}</td>
        <td>
          <button class="btn btn-sm" onclick="openCounterpartyModal('customer', ${c.id})">Изм.</button>
          <button class="btn btn-sm btn-danger" onclick="deleteCounterparty('customer', ${c.id}, '${c.name.replace(/'/g, "\\'")}')">Удал.</button>
        </td>
      </tr>`,
            )
            .join("");
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

document
  .getElementById("customerSearch")
  ?.addEventListener("input", debounce(loadCustomers, 350));

// ── Counterparty Modal (shared for supplier/customer) ──────
async function openCounterpartyModal(entityType, id = null) {
  const isEdit = id !== null;
  const srv = entityType === "supplier" ? api.suppliers : api.customers;
  const label = entityType === "supplier" ? "поставщика" : "клиента";
  let entity = {};

  if (isEdit) {
    try {
      entity = (await srv.get(id)).data;
    } catch (e) {
      toast("error", e.message);
      return;
    }
  }

  showModal(
    isEdit ? `Редактировать ${label}` : `Новый ${label}`,
    `<div class="form-grid2">
      <div class="form-group full">
        <label class="label">Наименование <span class="req">*</span></label>
        <input class="input" id="cp-name" value="${entity.name || ""}">
      </div>
      <div class="form-group">
        <label class="label">Контактное лицо</label>
        <input class="input" id="cp-contact" value="${entity.contact_name || ""}">
      </div>
      <div class="form-group">
        <label class="label">Телефон</label>
        <input class="input" id="cp-phone" value="${entity.phone || ""}">
      </div>
      <div class="form-group">
        <label class="label">Email</label>
        <input class="input" type="email" id="cp-email" value="${entity.email || ""}">
      </div>
      <div class="form-group">
        <label class="label">ИНН</label>
        <input class="input" id="cp-inn" value="${entity.inn || ""}">
      </div>
      <div class="form-group full">
        <label class="label">Адрес</label>
        <input class="input" id="cp-address" value="${entity.address || ""}">
      </div>
      ${
        isEdit
          ? `<div class="form-group">
        <label class="label">Статус</label>
        <select class="select" id="cp-active">
          <option value="true"  ${entity.is_active ? "selected" : ""}>Активен</option>
          <option value="false" ${!entity.is_active ? "selected" : ""}>Неактивен</option>
        </select>
      </div>`
          : ""
      }
    </div>`,
    `<button class="btn" onclick="closeModal()">Отмена</button>
     <button class="btn btn-primary" onclick="saveCounterparty('${entityType}', ${id})">Сохранить</button>`,
  );
}

async function saveCounterparty(entityType, id) {
  const srv = entityType === "supplier" ? api.suppliers : api.customers;
  const loader = entityType === "supplier" ? loadSuppliers : loadCustomers;
  const data = {
    name: qs("#cp-name").value.trim(),
    contact_name: qs("#cp-contact").value.trim() || null,
    phone: qs("#cp-phone").value.trim() || null,
    email: qs("#cp-email").value.trim() || null,
    inn: qs("#cp-inn").value.trim() || null,
    address: qs("#cp-address").value.trim() || null,
  };
  if (id) data.is_active = qs("#cp-active").value === "true";
  if (!data.name) {
    toast("error", "Введите наименование");
    return;
  }

  try {
    if (id) {
      await srv.update(id, data);
      toast("success", "Запись обновлена");
    } else {
      await srv.create(data);
      toast("success", "Запись добавлена");
    }
    closeModal();
    loader();
  } catch (err) {
    toast("error", "Ошибка", err.message);
  }
}

async function deleteCounterparty(entityType, id, name) {
  if (!confirm(`Удалить "${name}"?`)) return;
  const srv = entityType === "supplier" ? api.suppliers : api.customers;
  const loader = entityType === "supplier" ? loadSuppliers : loadCustomers;
  try {
    await srv.delete(id);
    toast("success", "Запись удалена");
    loader();
  } catch (err) {
    toast("error", "Нельзя удалить", err.message);
  }
}

// Keyboard shortcut: Escape closes modal
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});
