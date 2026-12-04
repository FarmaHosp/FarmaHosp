"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificacaoRepository = void 0;
const db_js_1 = require("../../database/db.js");
exports.notificacaoRepository = {
    async listarNaoLidas() {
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
        const result = await db_js_1.pool.query(query);
        return result.rows;
    },
    async marcarComoLida(id) {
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
        const result = await db_js_1.pool.query(query, [id]);
        return result.rows[0] || null;
    }
};
