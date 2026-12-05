import { pool } from "../../database/db.js";
import { notificacao } from "./notificacao.type.js";

export const notificacaoRepository = {
  async listarNaoLidas(): Promise<notificacao[]> {
    const query = `
      SELECT 
        id,
        medicamento_id,
        mensagem,
        lido,
        TO_CHAR(criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS criado_em
      FROM notificacoes
      WHERE lido = FALSE
      ORDER BY criado_em DESC
    `;

    const result = await pool.query(query);
    return result.rows;
  },

  async marcarComoLida(id: number): Promise<notificacao | null> {
    const query = `
      UPDATE notificacoes
      SET lido = TRUE
      WHERE id = $1
      RETURNING 
        id,
        medicamento_id,
        mensagem,
        lido,
        TO_CHAR(criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS criado_em
    `;

    const result = await pool.query(query, [id]);
    return result.rows[0] || null;
  }
};