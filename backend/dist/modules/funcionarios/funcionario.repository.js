"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buscarPorMatricula = buscarPorMatricula;
const db_js_1 = require("../../database/db.js");
// Buscar funcionário por matrícula
async function buscarPorMatricula(matricula) {
    const result = await db_js_1.pool.query("SELECT id, nome, matricula, senha FROM funcionarios WHERE matricula = $1", [matricula]);
    return result.rows[0] ?? null;
}
