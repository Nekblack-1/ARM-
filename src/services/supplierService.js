const { pool } = require("../config/database");
const { AppError } = require("../middleware/errorHandler");

const getAll = async ({ search, is_active } = {}) => {
  let query = "SELECT * FROM suppliers WHERE 1=1";
  const params = [];
  if (search) {
    params.push(`%${search}%`);
    query += ` AND (name ILIKE $${params.length} OR contact_name ILIKE $${params.length} OR inn ILIKE $${params.length})`;
  }
  if (is_active !== undefined) {
    params.push(is_active);
    query += ` AND is_active = $${params.length}`;
  }
  query += " ORDER BY name";
  const { rows } = await pool.query(query, params);
  return rows;
};

const getById = async (id) => {
  const { rows } = await pool.query("SELECT * FROM suppliers WHERE id=$1", [
    id,
  ]);
  if (!rows[0]) throw new AppError("Поставщик не найден", 404);
  return rows[0];
};

const create = async (data) => {
  const { name, contact_name, phone, email, address, inn } = data;
  const { rows } = await pool.query(
    `INSERT INTO suppliers (name, contact_name, phone, email, address, inn)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [
      name,
      contact_name || null,
      phone || null,
      email || null,
      address || null,
      inn || null,
    ],
  );
  return rows[0];
};

const update = async (id, data) => {
  await getById(id);
  const { name, contact_name, phone, email, address, inn, is_active } = data;
  const { rows } = await pool.query(
    `UPDATE suppliers SET name=$1, contact_name=$2, phone=$3, email=$4,
     address=$5, inn=$6, is_active=$7 WHERE id=$8 RETURNING *`,
    [
      name,
      contact_name || null,
      phone || null,
      email || null,
      address || null,
      inn || null,
      is_active,
      id,
    ],
  );
  return rows[0];
};

const remove = async (id) => {
  await getById(id);
  const { rows } = await pool.query(
    "SELECT COUNT(*) AS cnt FROM orders WHERE supplier_id=$1",
    [id],
  );
  if (parseInt(rows[0].cnt) > 0) {
    throw new AppError("Нельзя удалить поставщика, связанного с заказами", 409);
  }
  await pool.query("DELETE FROM suppliers WHERE id=$1", [id]);
  return { message: "Поставщик удалён" };
};

module.exports = { getAll, getById, create, update, remove };
