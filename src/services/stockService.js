const { pool } = require("../config/database");

const getAll = async ({ warehouse_id, product_id, low_stock } = {}) => {
  let query = `
    SELECT
      s.id,
      s.product_id,
      s.warehouse_id,
      s.quantity,
      s.updated_at,
      p.sku,
      p.name AS product_name,
      p.unit,
      p.price,
      p.is_active AS product_active,
      w.name AS warehouse_name
    FROM stock s
    JOIN products p ON p.id = s.product_id
    JOIN warehouses w ON w.id = s.warehouse_id
    WHERE 1=1
  `;
  const params = [];

  if (warehouse_id) {
    params.push(warehouse_id);
    query += ` AND s.warehouse_id = $${params.length}`;
  }
  if (product_id) {
    params.push(product_id);
    query += ` AND s.product_id = $${params.length}`;
  }
  if (low_stock === "true" || low_stock === true) {
    query += ` AND s.quantity < 10`;
  }

  query += " ORDER BY p.name, w.name";
  const { rows } = await pool.query(query, params);
  return rows;
};

const getWarehouses = async () => {
  const { rows } = await pool.query(
    "SELECT * FROM warehouses WHERE is_active=true ORDER BY name",
  );
  return rows;
};

module.exports = { getAll, getWarehouses };
