"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listar = listar;
exports.buscarPorId = buscarPorId;
exports.buscarPorNome = buscarPorNome;
exports.salvar = salvar;
exports.editar = editar;
exports.deletar = deletar;
const db_js_1 = require("../../database/db.js");
//buscar medicamentos
async function listar() {
    const result = await db_js_1.pool.query("SELECT * FROM medicamentos ORDER BY id");
    return result.rows;
}
//buscar medicamento por id
async function buscarPorId(id) {
    const result = await db_js_1.pool.query("SELECT * FROM medicamentos WHERE id = $1", [id]);
    return result.rows[0] ?? null;
}
//buscar medicamento por nome
async function buscarPorNome(nome) {
    const result = await db_js_1.pool.query("SELECT * FROM medicamentos WHERE nome ILIKE $1", [`%${nome}%`]);
    return result.rows;
}
//salvar medicamentos
async function salvar(nome, lote, validade, preco, estoque) {
    const resul = await db_js_1.pool.query("INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ($1, $2, $3, $4, $5)", [nome, lote, validade, preco, estoque]);
    return resul.rows[0];
}
// Editar medicamento
async function editar(id, nome, lote, validade, preco, estoque) {
    const result = await db_js_1.pool.query("UPDATE medicamentos SET nome = $1, lote = $2, validade = $3, preco = $4, estoque = $5 WHERE id = $6 RETURNING *", [nome, lote, validade, preco, estoque, id]);
    return result.rows[0];
}
//deletar medicamentos
async function deletar(id) {
    await db_js_1.pool.query("DELETE FROM medicamentos WHERE id = $1", [id]);
}
