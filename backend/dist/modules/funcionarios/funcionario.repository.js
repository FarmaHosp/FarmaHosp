"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buscarPorMatricula = buscarPorMatricula;
exports.listarAtivos = listarAtivos;
exports.desativar = desativar;
const db_js_1 = require("../../database/db.js");
// Buscar funcionário por matrícula
async function buscarPorMatricula(matricula) {
    const result = await db_js_1.pool.query("SELECT id, nome, matricula, senha, ativo FROM funcionarios WHERE matricula = $1", [matricula]);
    return result.rows[0] ?? null;
}
;
// Listar apenas funcionários ativos (para o painel de gestão)
async function listarAtivos() {
    const result = await db_js_1.pool.query("SELECT id, nome, matricula, ativo FROM funcionarios WHERE ativo = TRUE ORDER BY nome ASC");
    return result.rows;
}
;
// Soft Delete: desativa o funcionário sem apagar o histórico dele
async function desativar(id) {
    const result = await db_js_1.pool.query("UPDATE funcionarios SET ativo = FALSE WHERE id = $1 AND ativo = TRUE RETURNING id", [id]);
    return (result.rowCount ?? 0) > 0;
}
;
