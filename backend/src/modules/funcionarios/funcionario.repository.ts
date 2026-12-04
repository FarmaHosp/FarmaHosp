import { pool } from "../../database/db.js";
import { Funcionario } from "./funcionario.type.js";

// Buscar funcionário por matrícula
export async function buscarPorMatricula(matricula: string): Promise<Funcionario | null> {
    const result = await pool.query(
        "SELECT id, nome, matricula, senha, ativo FROM funcionarios WHERE matricula = $1",
        [matricula]
    );
    return result.rows[0] ?? null;
};

// Listar apenas funcionários ativos (para o painel de gestão)
export async  function listarAtivos(): Promise<Omit<Funcionario, "senha">[]> {
    const result = await pool.query(
       "SELECT id, nome, matricula, ativo FROM funcionarios WHERE ativo = TRUE ORDER BY nome ASC"
    );
    return result.rows
};

// Soft Delete: desativa o funcionário sem apagar o histórico dele

export async function desativar(id: number): Promise<boolean> {
    const result = await pool.query(
       "UPDATE funcionarios SET ativo = FALSE WHERE id = $1 AND ativo = TRUE RETURNING id",
        [id] 
    );
    return (result.rowCount ?? 0) > 0
};