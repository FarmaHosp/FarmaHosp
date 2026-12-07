import { pool } from "../../database/db.js";
import { Medicamento } from "./medicamento.type.js";

//buscar medicamentos
export async function listar(): Promise<Medicamento[]> {
    try {
        const result = await pool.query("SELECT * FROM medicamentos ORDER BY id");
        return result.rows;
    } catch (erro) {
        console.error("Erro ao listar medicamentos:", erro);
        throw erro;
    }
}

//buscar medicamento por id
export async function buscarPorId(id: number): Promise<Medicamento> {
    try {
        const result = await pool.query("SELECT * FROM medicamentos WHERE id = $1", [id]);
        return result.rows[0] ?? null;
    } catch (erro) {
        console.error("Erro ao buscar medicamento por id:", erro);
        throw erro;
    }
}

//buscar medicamento por nome
export async function buscarPorNome(nome: string): Promise<Medicamento[]> {
    try {
        const result = await pool.query("SELECT * FROM medicamentos WHERE nome ILIKE $1", [`%${nome}%`]);
        return result.rows;
    } catch (erro) {
        console.error("Erro ao buscar medicamento por nome:", erro);
        throw erro;
    }
}

//salvar medicamentos
export async function salvar(nome: string, lote: string, validade: Date, preco: number, estoque: number): Promise<Medicamento> {
    try {
        const resul = await pool.query("INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ($1, $2, $3, $4, $5)", [nome, lote, validade, preco, estoque]);
        return resul.rows[0];
    } catch (erro) {
        console.error("Erro ao salvar medicamento:", erro);
        throw erro;
    }
}

// Editar medicamento
export async function editar( id: number, nome: string, lote: string, validade: Date, preco: number, estoque: number): Promise<Medicamento> {
    try {
        const result = await pool.query("UPDATE medicamentos SET nome = $1, lote = $2, validade = $3, preco = $4, estoque = $5 WHERE id = $6 RETURNING *",
            [nome, lote, validade, preco, estoque, id]
        );

        return result.rows[0];
    } catch (erro) {
        console.error("Erro ao editar medicamento:", erro);
        throw erro;
    }
}

//deletar medicamento
export async function deletar(id: number) {
    try {
        await pool.query("DELETE FROM medicamentos WHERE id = $1", [id]);
    } catch (erro) {
        console.error("Erro ao deletar medicamento:", erro);
        throw erro;
    }
}