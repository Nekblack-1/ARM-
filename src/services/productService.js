const { pool } = require("../config/database");
const { AppError } = require("../middleware/errorHandler");

const getAll = async ({ search, category_id, is_active } = {}) => {
  let query = `
    SELECT p.*, pc.name AS category_name
    FROM products p
    LEFT JOIN product_categories pc ON pc.id = p.category_id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    query += ` AND (p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`;
  }
  if (category_id) {
    params.push(category_id);
    query += ` AND p.category_id = $${params.length}`;
  }
  if (is_active !== undefined) {
    params.push(is_active);
    query += ` AND p.is_active = $${params.length}`;
  }

  query += " ORDER BY p.name";
  const { rows } = await pool.query(query, params);
  return rows;
};

const getById = async (id) => {
  const { rows } = await pool.query(
    `SELECT p.*, pc.name AS category_name
     FROM products p
     LEFT JOIN product_categories pc ON pc.id = p.category_id
     WHERE p.id = $1`,
    [id],
  );
  if (!rows[0]) throw new AppError("Товар не найден", 404);
  return rows[0];
};

const create = async ({ sku, name, description, category_id, unit, price }) => {
  const { rows } = await pool.query(
    `INSERT INTO products (sku, name, description, category_id, unit, price)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      sku,
      name,
      description || null,
      category_id || null,
      unit || "шт",
      price || 0,
    ],
  );
  return rows[0];
};

const update = async (
  id,
  { sku, name, description, category_id, unit, price, is_active },
) => {
  await getById(id);
  const { rows } = await pool.query(
    `UPDATE products
     SET sku=$1, name=$2, description=$3, category_id=$4, unit=$5, price=$6, is_active=$7
     WHERE id=$8
     RETURNING *`,
    [
      sku,
      name,
      description || null,
      category_id || null,
      unit,
      price,
      is_active,
      id,
    ],
  );
  return rows[0];
};

const remove = async (id) => {
  await getById(id);
  // Проверяем, есть ли остатки
  const { rows } = await pool.query(
    "SELECT COALESCE(SUM(quantity),0) AS total FROM stock WHERE product_id=$1",
    [id],
  );
  if (parseFloat(rows[0].total) > 0) {
    throw new AppError("Нельзя удалить товар с ненулевым остатком", 409);
  }
  await pool.query("DELETE FROM products WHERE id=$1", [id]);
  return { message: "Товар удалён" };
};

const getCategories = async () => {
  const { rows } = await pool.query(
    "SELECT * FROM product_categories ORDER BY name",
  );
  return rows;
};

module.exports = { getAll, getById, create, update, remove, getCategories };
