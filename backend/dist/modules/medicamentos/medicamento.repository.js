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
    try {
        const result = await db_js_1.pool.query("SELECT * FROM medicamentos ORDER BY id");
        return result.rows;
    }
    catch (erro) {
        console.error("Erro ao listar medicamentos:", erro);
        throw erro;
    }
}
//buscar medicamento por id
async function buscarPorId(id) {
    try {
        const result = await db_js_1.pool.query("SELECT * FROM medicamentos WHERE id = $1", [id]);
        return result.rows[0] ?? null;
    }
    catch (erro) {
        console.error("Erro ao buscar medicamento por id:", erro);
        throw erro;
    }
}
//buscar medicamento por nome
async function buscarPorNome(nome) {
    try {
        const result = await db_js_1.pool.query("SELECT * FROM medicamentos WHERE nome ILIKE $1", [`%${nome}%`]);
        return result.rows;
    }
    catch (erro) {
        console.error("Erro ao buscar medicamento por nome:", erro);
        throw erro;
    }
}
//salvar medicamentos
async function salvar(nome, lote, validade, preco, estoque) {
    try {
        const resul = await db_js_1.pool.query("INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ($1, $2, $3, $4, $5)", [nome, lote, validade, preco, estoque]);
        return resul.rows[0];
    }
    catch (erro) {
        console.error("Erro ao salvar medicamento:", erro);
        throw erro;
    }
}
// Editar medicamento
async function editar(id, nome, lote, validade, preco, estoque) {
    try {
        const result = await db_js_1.pool.query("UPDATE medicamentos SET nome = $1, lote = $2, validade = $3, preco = $4, estoque = $5 WHERE id = $6 RETURNING *", [nome, lote, validade, preco, estoque, id]);
        return result.rows[0];
    }
    catch (erro) {
        console.error("Erro ao editar medicamento:", erro);
        throw erro;
    }
}
//deletar medicamento
async function deletar(id) {
    try {
        await db_js_1.pool.query("DELETE FROM medicamentos WHERE id = $1", [id]);
    }
    catch (erro) {
        console.error("Erro ao deletar medicamento:", erro);
        throw erro;
    }
}
