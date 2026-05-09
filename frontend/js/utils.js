/* ── Utils ───────────────────────────────────────────────── */

const fmt = {
  num: (v, d = 2) => {
    if (v == null) return "—";
    return parseFloat(v).toLocaleString("ru-RU", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  },
  date: (v) => {
    if (!v) return "—";
    return new Date(v).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  },
  shortDate: (v) => {
    if (!v) return "—";
    return new Date(v).toLocaleDateString("ru-RU");
  },
};

function toast(type, title, msg = "") {
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `
    <div class="toast-icon">${icons[type] || "·"}</div>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${msg ? `<div class="toast-msg">${msg}</div>` : ""}
    </div>`;
  document.getElementById("toastContainer").appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 300);
  }, 4000);
}

function showModal(title, bodyHTML, footerHTML = "") {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHTML;
  document.getElementById("modalFooter").innerHTML = footerHTML;
  document.getElementById("modalOverlay").classList.add("open");
}

function closeModal(e) {
  if (!e || e.target === document.getElementById("modalOverlay")) {
    document.getElementById("modalOverlay").classList.remove("open");
  }
}

function qs(sel, ctx = document) {
  return ctx.querySelector(sel);
}
function qsa(sel, ctx = document) {
  return [...ctx.querySelectorAll(sel)];
}

function buildQuery(params) {
  const q = Object.entries(params)
    .filter(([, v]) => v !== "" && v != null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return q ? `?${q}` : "";
}

function badge(type) {
  const map = {
    // order types
    incoming: ["badge-blue", "Приход"],
    outgoing: ["badge-amber", "Расход"],
    // order statuses
    draft: ["badge-grey", "Черновик"],
    completed: ["badge-green", "Проведён"],
    cancelled: ["badge-red", "Отменён"],
    // tx types
    receipt: ["badge-green", "▲ Приход"],
    shipment: ["badge-red", "▼ Расход"],
    adjustment: ["badge-blue", "◆ Коррекция"],
    transfer: ["badge-amber", "↔ Перемещение"],
    // boolean
    true: ["badge-green", "Активен"],
    false: ["badge-grey", "Неактивен"],
  };
  const [cls, label] = map[type] ?? ["badge-grey", type];
  return `<span class="badge ${cls}">${label}</span>`;
}

function emptyRow(cols, msg = "Нет данных") {
  return `<tr><td colspan="${cols}" class="empty">${msg}</td></tr>`;
}

function optionsList(arr, valKey, labelKey, selected = "") {
  return arr
    .map(
      (item) =>
        `<option value="${item[valKey]}" ${item[valKey] == selected ? "selected" : ""}>${item[labelKey]}</option>`,
    )
    .join("");
}

// Debounce
function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

// Populate warehouse selects
async function populateWarehouses(selectIds = []) {
  const { data } = await api.stock.warehouses();
  selectIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el)
      el.innerHTML =
        `<option value="">Выберите склад</option>` +
        optionsList(data, "id", "name");
  });
  return data;
}

async function populateSuppliers(selectId) {
  const { data } = await api.suppliers.list();
  const el = document.getElementById(selectId);
  if (el)
    el.innerHTML =
      `<option value="">Выберите поставщика</option>` +
      optionsList(data, "id", "name");
  return data;
}

async function populateCustomers(selectId) {
  const { data } = await api.customers.list();
  const el = document.getElementById(selectId);
  if (el)
    el.innerHTML =
      `<option value="">Выберите клиента</option>` +
      optionsList(data, "id", "name");
  return data;
}
