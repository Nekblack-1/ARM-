#!/usr/bin/env node
/**
 * Инициализация базы данных из schema.sql
 * Запуск: node src/scripts/initDb.js
 */
require("dotenv").config();

const { Client } = require("pg");
const fs = require("fs");
const path = require("path");

const schemaPath = path.join(__dirname, "../../database/schema.sql");

async function initDb() {
  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432"),
    database: process.env.DB_NAME || "warehouse_arm",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
  });

  try {
    await client.connect();
    console.log("✓ Подключено к PostgreSQL");

    const sql = fs.readFileSync(schemaPath, "utf8");
    await client.query(sql);
    console.log("✓ Схема создана и заполнена начальными данными");
  } catch (err) {
    console.error("✕ Ошибка инициализации БД:", err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

initDb();
