-- ============================================================
-- АРМ Работника Склада — PostgreSQL Schema
-- ============================================================

-- Расширения
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- СПРАВОЧНИКИ
-- ============================================================

-- Склады
CREATE TABLE warehouses (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    address     TEXT,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_warehouses_is_active ON warehouses(is_active);

-- Поставщики
CREATE TABLE suppliers (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    contact_name VARCHAR(255),
    phone        VARCHAR(50),
    email        VARCHAR(255),
    address      TEXT,
    inn          VARCHAR(20) UNIQUE,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_suppliers_inn ON suppliers(inn) WHERE inn IS NOT NULL;
CREATE INDEX idx_suppliers_is_active ON suppliers(is_active);
CREATE INDEX idx_suppliers_name ON suppliers(name);

-- Клиенты
CREATE TABLE customers (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    contact_name VARCHAR(255),
    phone        VARCHAR(50),
    email        VARCHAR(255),
    address      TEXT,
    inn          VARCHAR(20) UNIQUE,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_customers_inn ON customers(inn) WHERE inn IS NOT NULL;
CREATE INDEX idx_customers_is_active ON customers(is_active);
CREATE INDEX idx_customers_name ON customers(name);

-- Категории товаров
CREATE TABLE product_categories (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(255) NOT NULL UNIQUE,
    parent_id  INT REFERENCES product_categories(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Товары
CREATE TABLE products (
    id          SERIAL PRIMARY KEY,
    sku         VARCHAR(100) NOT NULL UNIQUE,
    name        VARCHAR(500) NOT NULL,
    description TEXT,
    category_id INT REFERENCES product_categories(id) ON DELETE SET NULL,
    unit        VARCHAR(50) NOT NULL DEFAULT 'шт',
    price       NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_is_active ON products(is_active);

-- ============================================================
-- ОСТАТКИ
-- ============================================================

CREATE TABLE stock (
    id           SERIAL PRIMARY KEY,
    product_id   INT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    warehouse_id INT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    quantity     NUMERIC(15, 3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, warehouse_id)
);

CREATE INDEX idx_stock_product_id ON stock(product_id);
CREATE INDEX idx_stock_warehouse_id ON stock(warehouse_id);

-- ============================================================
-- ЗАКАЗЫ / ДОКУМЕНТЫ
-- ============================================================

CREATE TYPE order_type AS ENUM ('incoming', 'outgoing');
CREATE TYPE order_status AS ENUM ('draft', 'confirmed', 'completed', 'cancelled');

CREATE TABLE orders (
    id           SERIAL PRIMARY KEY,
    order_number VARCHAR(50) NOT NULL UNIQUE,
    type         order_type NOT NULL,
    status       order_status NOT NULL DEFAULT 'draft',
    supplier_id  INT REFERENCES suppliers(id) ON DELETE SET NULL,
    customer_id  INT REFERENCES customers(id) ON DELETE SET NULL,
    warehouse_id INT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    notes        TEXT,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    created_by   VARCHAR(255) NOT NULL DEFAULT 'system',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    CONSTRAINT chk_order_counterparty CHECK (
        (type = 'incoming' AND supplier_id IS NOT NULL) OR
        (type = 'outgoing' AND customer_id IS NOT NULL)
    )
);

CREATE INDEX idx_orders_type ON orders(type);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_supplier_id ON orders(supplier_id);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_warehouse_id ON orders(warehouse_id);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);

-- Позиции заказа
CREATE TABLE order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity   NUMERIC(15, 3) NOT NULL CHECK (quantity > 0),
    price      NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    amount     NUMERIC(15, 2) GENERATED ALWAYS AS (quantity * price) STORED,
    UNIQUE (order_id, product_id)
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);

-- ============================================================
-- ИСТОРИЯ ОПЕРАЦИЙ / ТРАНЗАКЦИИ
-- ============================================================

CREATE TYPE transaction_type AS ENUM ('receipt', 'shipment', 'adjustment', 'transfer');

CREATE TABLE transactions (
    id           SERIAL PRIMARY KEY,
    type         transaction_type NOT NULL,
    product_id   INT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    warehouse_id INT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    order_id     INT REFERENCES orders(id) ON DELETE SET NULL,
    quantity     NUMERIC(15, 3) NOT NULL,
    quantity_before NUMERIC(15, 3) NOT NULL DEFAULT 0,
    quantity_after  NUMERIC(15, 3) NOT NULL DEFAULT 0,
    price        NUMERIC(15, 2) NOT NULL DEFAULT 0,
    amount       NUMERIC(15, 2) GENERATED ALWAYS AS (ABS(quantity) * price) STORED,
    notes        TEXT,
    created_by   VARCHAR(255) NOT NULL DEFAULT 'system',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_product_id ON transactions(product_id);
CREATE INDEX idx_transactions_warehouse_id ON transactions(warehouse_id);
CREATE INDEX idx_transactions_order_id ON transactions(order_id);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);

-- ============================================================
-- ФУНКЦИИ И ТРИГГЕРЫ
-- ============================================================

-- Автообновление updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_warehouses_updated_at
    BEFORE UPDATE ON warehouses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_suppliers_updated_at
    BEFORE UPDATE ON suppliers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_stock_updated_at
    BEFORE UPDATE ON stock
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- НАЧАЛЬНЫЕ ДАННЫЕ
-- ============================================================

INSERT INTO warehouses (name, address, description) VALUES
    ('Главный склад', 'г. Душанбе, ул. Складская, 1', 'Основной склад предприятия'),
    ('Склад №2', 'г. Душанбе, ул. Промышленная, 15', 'Дополнительный склад');

INSERT INTO product_categories (name) VALUES
    ('Электроника'),
    ('Бытовая техника'),
    ('Продукты питания'),
    ('Строительные материалы'),
    ('Офисные товары');

INSERT INTO suppliers (name, contact_name, phone, email, inn) VALUES
    ('ООО "ТехноПоставки"', 'Иванов И.И.', '+992 900 111 111', 'techno@supply.tj', '1234567890'),
    ('ИП Рахимов А.', 'Рахимов А.', '+992 900 222 222', 'rahimov@mail.tj', '0987654321'),
    ('ЗАО "МегаТорг"', 'Петрова М.С.', '+992 900 333 333', 'mega@torg.tj', '1122334455');

INSERT INTO customers (name, contact_name, phone, email, inn) VALUES
    ('ООО "Розница Плюс"', 'Смирнов В.В.', '+992 900 444 444', 'roznica@plus.tj', '5544332211'),
    ('ИП Назаров Б.', 'Назаров Б.', '+992 900 555 555', 'nazarov@mail.tj', '6677889900'),
    ('ТОО "Торговый Дом"', 'Алиев Д.М.', '+992 900 666 666', 'tordom@td.tj', '9988776655');

INSERT INTO products (sku, name, category_id, unit, price) VALUES
    ('ELEC-001', 'Ноутбук Lenovo IdeaPad 15', 1, 'шт', 8500.00),
    ('ELEC-002', 'Монитор Samsung 24"', 1, 'шт', 3200.00),
    ('ELEC-003', 'Клавиатура + мышь (комплект)', 1, 'шт', 850.00),
    ('TECH-001', 'Холодильник LG 350л', 2, 'шт', 12000.00),
    ('TECH-002', 'Микроволновая печь Samsung', 2, 'шт', 2100.00),
    ('FOOD-001', 'Масло подсолнечное 1л', 3, 'бут', 45.00),
    ('FOOD-002', 'Мука пшеничная 50кг', 3, 'меш', 180.00),
    ('BUILD-001', 'Цемент M400 50кг', 4, 'меш', 95.00),
    ('BUILD-002', 'Кирпич красный (поддон)', 4, 'под', 4500.00),
    ('OFFI-001', 'Бумага А4 500л (пачка)', 5, 'пач', 65.00);

-- Начальные остатки
INSERT INTO stock (product_id, warehouse_id, quantity) VALUES
    (1, 1, 25), (2, 1, 40), (3, 1, 100),
    (4, 1, 8),  (5, 1, 15), (6, 1, 500),
    (7, 1, 200),(8, 1, 300),(9, 1, 10),
    (10,1, 1000),
    (1, 2, 5),  (2, 2, 10), (6, 2, 200);