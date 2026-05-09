const { pool, withTransaction } = require("../config/database");
const { AppError } = require("../middleware/errorHandler");

// Генерация номера документа
const generateOrderNumber = async (client, type) => {
  const prefix = type === "incoming" ? "ПРХ" : "ОТГ";
  const year = new Date().getFullYear();
  const { rows } = await client.query(
    `SELECT COUNT(*) AS cnt FROM orders WHERE type=$1 AND EXTRACT(YEAR FROM created_at)=$2`,
    [type, year],
  );
  const num = String(parseInt(rows[0].cnt) + 1).padStart(5, "0");
  return `${prefix}-${year}-${num}`;
};

const getAll = async ({
  type,
  status,
  warehouse_id,
  supplier_id,
  customer_id,
  date_from,
  date_to,
} = {}) => {
  let query = `
    SELECT
      o.*,
      w.name AS warehouse_name,
      s.name AS supplier_name,
      c.name AS customer_name,
      COUNT(oi.id) AS items_count
    FROM orders o
    JOIN warehouses w ON w.id = o.warehouse_id
    LEFT JOIN suppliers s ON s.id = o.supplier_id
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE 1=1
  `;
  const params = [];

  if (type) {
    params.push(type);
    query += ` AND o.type=$${params.length}`;
  }
  if (status) {
    params.push(status);
    query += ` AND o.status=$${params.length}`;
  }
  if (warehouse_id) {
    params.push(warehouse_id);
    query += ` AND o.warehouse_id=$${params.length}`;
  }
  if (supplier_id) {
    params.push(supplier_id);
    query += ` AND o.supplier_id=$${params.length}`;
  }
  if (customer_id) {
    params.push(customer_id);
    query += ` AND o.customer_id=$${params.length}`;
  }
  if (date_from) {
    params.push(date_from);
    query += ` AND o.created_at >= $${params.length}`;
  }
  if (date_to) {
    params.push(date_to);
    query += ` AND o.created_at <= $${params.length}::date + interval '1 day'`;
  }

  query += " GROUP BY o.id, w.name, s.name, c.name ORDER BY o.created_at DESC";
  const { rows } = await pool.query(query, params);
  return rows;
};

const getById = async (id) => {
  const { rows: orders } = await pool.query(
    `SELECT o.*, w.name AS warehouse_name, s.name AS supplier_name, c.name AS customer_name
     FROM orders o
     JOIN warehouses w ON w.id = o.warehouse_id
     LEFT JOIN suppliers s ON s.id = o.supplier_id
     LEFT JOIN customers c ON c.id = o.customer_id
     WHERE o.id=$1`,
    [id],
  );
  if (!orders[0]) throw new AppError("Заказ не найден", 404);

  const { rows: items } = await pool.query(
    `SELECT oi.*, p.name AS product_name, p.sku, p.unit
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id=$1`,
    [id],
  );

  return { ...orders[0], items };
};

// Создание черновика заказа
const create = async (data) => {
  const {
    type,
    warehouse_id,
    supplier_id,
    customer_id,
    notes,
    items,
    created_by,
  } = data;

  if (!items || items.length === 0) {
    throw new AppError("Добавьте хотя бы одну позицию", 400);
  }

  return withTransaction(async (client) => {
    const order_number = await generateOrderNumber(client, type);

    const {
      rows: [order],
    } = await client.query(
      `INSERT INTO orders (order_number, type, status, warehouse_id, supplier_id, customer_id, notes, created_by)
       VALUES ($1,$2,'draft',$3,$4,$5,$6,$7) RETURNING *`,
      [
        order_number,
        type,
        warehouse_id,
        supplier_id || null,
        customer_id || null,
        notes || null,
        created_by || "system",
      ],
    );

    let totalAmount = 0;
    for (const item of items) {
      const {
        rows: [prod],
      } = await client.query("SELECT price FROM products WHERE id=$1", [
        item.product_id,
      ]);
      if (!prod)
        throw new AppError(`Товар id=${item.product_id} не найден`, 404);
      const price = item.price !== undefined ? item.price : prod.price;
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1,$2,$3,$4)`,
        [order.id, item.product_id, item.quantity, price],
      );
      totalAmount += parseFloat(item.quantity) * parseFloat(price);
    }

    await client.query("UPDATE orders SET total_amount=$1 WHERE id=$2", [
      totalAmount,
      order.id,
    ]);

    return getById(order.id);
  });
};

// Проведение (подтверждение) заказа — изменяет остатки
const complete = async (orderId, created_by = "system") => {
  return withTransaction(async (client) => {
    const {
      rows: [order],
    } = await client.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [
      orderId,
    ]);
    if (!order) throw new AppError("Заказ не найден", 404);
    if (order.status === "completed")
      throw new AppError("Заказ уже проведён", 409);
    if (order.status === "cancelled")
      throw new AppError("Заказ отменён и не может быть проведён", 409);

    const { rows: items } = await client.query(
      "SELECT * FROM order_items WHERE order_id=$1",
      [orderId],
    );
    if (items.length === 0) throw new AppError("Нет позиций в заказе", 400);

    for (const item of items) {
      // Получаем или создаём запись об остатке
      const {
        rows: [stockRow],
      } = await client.query(
        `INSERT INTO stock (product_id, warehouse_id, quantity)
         VALUES ($1, $2, 0)
         ON CONFLICT (product_id, warehouse_id) DO UPDATE SET quantity = stock.quantity
         RETURNING *`,
        [item.product_id, order.warehouse_id],
      );

      const before = parseFloat(stockRow.quantity);

      if (order.type === "outgoing") {
        if (before < parseFloat(item.quantity)) {
          const {
            rows: [prod],
          } = await client.query("SELECT name FROM products WHERE id=$1", [
            item.product_id,
          ]);
          throw new AppError(
            `Недостаточно остатка "${prod.name}": нужно ${item.quantity}, доступно ${before}`,
            400,
          );
        }
      }

      const delta =
        order.type === "incoming"
          ? parseFloat(item.quantity)
          : -parseFloat(item.quantity);
      const after = before + delta;

      await client.query(
        "UPDATE stock SET quantity=$1 WHERE product_id=$2 AND warehouse_id=$3",
        [after, item.product_id, order.warehouse_id],
      );

      // Пишем транзакцию
      await client.query(
        `INSERT INTO transactions (type, product_id, warehouse_id, order_id, quantity, quantity_before, quantity_after, price, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          order.type === "incoming" ? "receipt" : "shipment",
          item.product_id,
          order.warehouse_id,
          orderId,
          delta,
          before,
          after,
          item.price,
          created_by,
        ],
      );
    }

    await client.query(
      `UPDATE orders SET status='completed', completed_at=NOW() WHERE id=$1`,
      [orderId],
    );

    return getById(orderId);
  });
};

// Отмена заказа (только для непроведённых)
const cancel = async (orderId) => {
  const {
    rows: [order],
  } = await pool.query("SELECT * FROM orders WHERE id=$1", [orderId]);
  if (!order) throw new AppError("Заказ не найден", 404);
  if (order.status === "completed")
    throw new AppError("Нельзя отменить проведённый заказ", 409);
  if (order.status === "cancelled")
    throw new AppError("Заказ уже отменён", 409);

  const {
    rows: [updated],
  } = await pool.query(
    `UPDATE orders SET status='cancelled' WHERE id=$1 RETURNING *`,
    [orderId],
  );
  return updated;
};

module.exports = { getAll, getById, create, complete, cancel };
