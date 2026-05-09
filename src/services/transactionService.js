const { pool } = require("../config/database");

const getAll = async ({
  type,
  product_id,
  warehouse_id,
  date_from,
  date_to,
  limit = 100,
  offset = 0,
} = {}) => {
  let query = `
    SELECT
      t.*,
      p.name AS product_name,
      p.sku,
      p.unit,
      w.name AS warehouse_name,
      o.order_number
    FROM transactions t
    JOIN products p ON p.id = t.product_id
    JOIN warehouses w ON w.id = t.warehouse_id
    LEFT JOIN orders o ON o.id = t.order_id
    WHERE 1=1
  `;
  const params = [];

  if (type) {
    params.push(type);
    query += ` AND t.type=$${params.length}`;
  }
  if (product_id) {
    params.push(product_id);
    query += ` AND t.product_id=$${params.length}`;
  }
  if (warehouse_id) {
    params.push(warehouse_id);
    query += ` AND t.warehouse_id=$${params.length}`;
  }
  if (date_from) {
    params.push(date_from);
    query += ` AND t.created_at >= $${params.length}`;
  }
  if (date_to) {
    params.push(date_to);
    query += ` AND t.created_at <= $${params.length}::date + interval '1 day'`;
  }

  query += ` ORDER BY t.created_at DESC`;

  // Count
  const countQuery = query.replace(
    /SELECT[\s\S]+?FROM/,
    "SELECT COUNT(*) AS total FROM",
  );
  const {
    rows: [{ total }],
  } = await pool.query(countQuery.split("ORDER BY")[0], params);

  params.push(parseInt(limit));
  query += ` LIMIT $${params.length}`;
  params.push(parseInt(offset));
  query += ` OFFSET $${params.length}`;

  const { rows } = await pool.query(query, params);
  return { rows, total: parseInt(total) };
};

module.exports = { getAll };
