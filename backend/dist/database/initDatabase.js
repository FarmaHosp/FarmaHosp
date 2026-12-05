"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inicializarBanco = inicializarBanco;
const fs_1 = require("fs");
async function inicializarBanco() {
    const createTable = (0, fs_1.readFileSync)("./src/database/migrations/001_create_tabels.sql", "utf-8");
    const insetTable = (0, fs_1.readFileSync)("./src/database/migrations/002_seed_database.sql", "utf-8");

    //await pool.query(createTable);
    // await pool.query(insetTable);

    //const createTable = readFileSync("./src/database/migrations/001_create_tabels.sql", "utf-8")

    await pool.query(createTable);
    //await pool.query(insetTable);

    console.log("Inicialização bem suscedida");
}
