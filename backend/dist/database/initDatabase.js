"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inicializarBanco = inicializarBanco;
const fs_1 = require("fs");
const db_js_1 = require("./db.js");
async function inicializarBanco() {
    const createTable = (0, fs_1.readFileSync)("./src/database/migrations/001_create_tabels.sql", "utf-8");
    const insetTable = (0, fs_1.readFileSync)("./src/database/migrations/002_seed_database.sql", "utf-8");
    //const createTable = readFileSync("./src/database/migrations/001_create_tabels.sql", "utf-8")
    await db_js_1.pool.query(createTable);
    //await pool.query(insetTable);
    console.log("Inicialização bem suscedida");
}
