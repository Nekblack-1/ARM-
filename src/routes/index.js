const express = require("express");
const router = express.Router();

const productController = require("../controllers/productController");
const supplierController = require("../controllers/supplierController");
const customerController = require("../controllers/customerController");
const stockController = require("../controllers/stockController");
const orderController = require("../controllers/orderController");
const transactionController = require("../controllers/transactionController");

// ── Products ──────────────────────────────────────────────
router.get("/products/categories", productController.getCategories);
router.get("/products", productController.getAll);
router.get("/products/:id", productController.getById);
router.post("/products", productController.create);
router.put("/products/:id", productController.update);
router.delete("/products/:id", productController.remove);

// ── Suppliers ─────────────────────────────────────────────
router.get("/suppliers", supplierController.getAll);
router.get("/suppliers/:id", supplierController.getById);
router.post("/suppliers", supplierController.create);
router.put("/suppliers/:id", supplierController.update);
router.delete("/suppliers/:id", supplierController.remove);

// ── Customers ─────────────────────────────────────────────
router.get("/customers", customerController.getAll);
router.get("/customers/:id", customerController.getById);
router.post("/customers", customerController.create);
router.put("/customers/:id", customerController.update);
router.delete("/customers/:id", customerController.remove);

// ── Stock ─────────────────────────────────────────────────
router.get("/warehouses", stockController.getWarehouses);
router.get("/stock", stockController.getAll);

// ── Orders ────────────────────────────────────────────────
router.get("/orders", orderController.getAll);
router.get("/orders/:id", orderController.getById);
router.post("/orders", orderController.create);
router.post("/orders/:id/complete", orderController.complete);
router.post("/orders/:id/cancel", orderController.cancel);

// ── Transactions ──────────────────────────────────────────
router.get("/transactions", transactionController.getAll);

module.exports = router;
