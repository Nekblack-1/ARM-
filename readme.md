# АРМ Работника Склада — Инструкция по запуску

## Структура проекта

```
warehouse-arm/
├── database/
│   └── schema.sql              # SQL-схема PostgreSQL (все таблицы, индексы, данные)
│
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js           # Точка входа Express
│       ├── config/
│       │   └── database.js     # Пул соединений pg
│       ├── middleware/
│       │   └── errorHandler.js # Централизованная обработка ошибок
│       ├── routes/
│       │   └── index.js        # Все REST-маршруты
│       ├── controllers/        # HTTP-контроллеры (тонкий слой)
│       │   ├── productController.js
│       │   ├── supplierController.js
│       │   ├── customerController.js
│       │   ├── stockController.js
│       │   ├── orderController.js
│       │   └── transactionController.js
│       ├── services/           # Бизнес-логика
│       │   ├── productService.js
│       │   ├── supplierService.js
│       │   ├── customerService.js
│       │   ├── stockService.js
│       │   ├── orderService.js       # Приём/отгрузка + изменение остатков
│       │   └── transactionService.js
│       └── scripts/
│           └── initDb.js       # Инициализация БД
│
└── frontend/
    ├── index.html              # SPA (Single Page Application)
    ├── css/
    │   └── style.css           # Тёмная промышленная тема
    └── js/
        ├── api.js              # REST-клиент
        ├── utils.js            # Хелперы, форматирование
        └── app.js              # Вся логика приложения
```

---

## Требования

- **Node.js** >= 18
- **PostgreSQL** >= 14
- **npm** >= 9

---

## Шаг 1 — Создание базы данных

```bash
# Подключитесь к PostgreSQL
psql -U postgres

# Создайте базу данных
CREATE DATABASE warehouse_arm;
\q
```

---

## Шаг 2 — Настройка окружения

```bash
cd backend
cp .env.example .env
```

Отредактируйте `.env`:

```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_NAME=warehouse_arm
DB_USER=postgres
DB_PASSWORD=ваш_пароль
```

---

## Шаг 3 — Инициализация БД (схема + начальные данные)

```bash
cd backend
npm install
npm run db:init
```

Будет создано:
- 8 таблиц (products, suppliers, customers, warehouses, stock, orders, order_items, transactions)
- 2 склада, 3 поставщика, 3 клиента, 10 товаров с остатками

---

## Шаг 4 — Запуск сервера

```bash
# Режим разработки (с автоперезагрузкой)
npm run dev

# Режим production
npm start
```

---

## Шаг 5 — Открыть приложение

```
http://localhost:3000
```

---

## REST API — сводка эндпоинтов

### Товары
| Метод | URL | Описание |
|-------|-----|----------|
| GET | /api/products | Список товаров (параметры: search, category_id) |
| GET | /api/products/:id | Товар по ID |
| POST | /api/products | Создать товар |
| PUT | /api/products/:id | Обновить товар |
| DELETE | /api/products/:id | Удалить товар |
| GET | /api/products/categories | Категории |

### Поставщики / Клиенты
| Метод | URL | Описание |
|-------|-----|----------|
| GET/POST | /api/suppliers | Список / создание |
| GET/PUT/DELETE | /api/suppliers/:id | CRUD |
| GET/POST | /api/customers | Список / создание |
| GET/PUT/DELETE | /api/customers/:id | CRUD |

### Склад
| Метод | URL | Описание |
|-------|-----|----------|
| GET | /api/warehouses | Список складов |
| GET | /api/stock | Остатки (параметры: warehouse_id, low_stock) |

### Документы
| Метод | URL | Описание |
|-------|-----|----------|
| GET | /api/orders | Список документов (фильтры: type, status, date_from, date_to) |
| GET | /api/orders/:id | Документ с позициями |
| POST | /api/orders | Создать черновик |
| POST | /api/orders/:id/complete | Провести (изменяет остатки) |
| POST | /api/orders/:id/cancel | Отменить |

### История
| Метод | URL | Описание |
|-------|-----|----------|
| GET | /api/transactions | История операций (фильтры + пагинация limit/offset) |

### Здоровье
| Метод | URL | Описание |
|-------|-----|----------|
| GET | /api/health | Проверка соединения с БД |

---

## Архитектура

```
HTTP Request
    ↓
Express Router (routes/index.js)
    ↓
Controller (thin layer — только HTTP)
    ↓
Service (бизнес-логика, транзакции)
    ↓
PostgreSQL (через pg Pool)
```

Проведение заказа (`POST /api/orders/:id/complete`) выполняется **атомарно** в одной транзакции:
1. Блокирует запись заказа (`FOR UPDATE`)
2. Для каждой позиции: получает/создаёт запись в `stock`
3. Проверяет достаточность остатка (для отгрузки)
4. Обновляет `stock`
5. Записывает строку в `transactions`
6. Меняет статус заказа на `completed`

При любой ошибке — полный откат (`ROLLBACK`).