import { pool } from "../../database/db.js";
import { Funcionario } from "./funcionario.type.js";

// Buscar funcionário por matrícula
export async function buscarPorMatricula(matricula: string): Promise<Funcionario | null> {
    const result = await pool.query(
        "SELECT id, nome, matricula, senha FROM funcionarios WHERE matricula = $1",
        [matricula]
    );
    return result.rows[0] ?? null;
}