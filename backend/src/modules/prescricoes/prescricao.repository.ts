import { PoolClient } from "pg";
import { pool } from "../../database/db.js";
import { PrescricaoExterna } from "./prescricao.type.js";

export class PrescricaoRepository {

    static async receberPrescricao( prescricao: PrescricaoExterna) {
        // 1. Validações dos dados recebidos
        if (!Number.isInteger(prescricao.id_externo) || prescricao.id_externo <= 0 ) {
            throw new Error("ID externo inválido.");
        }

        if ( !Number.isInteger(prescricao.leito_id) || prescricao.leito_id <= 0) {
            throw new Error("ID do leito inválido.");
        }

        if (typeof prescricao.data_emissao !== "string" || Number.isNaN(Date.parse(prescricao.data_emissao))) {
            throw new Error("Data de emissão inválida.");
        }

        if (!Array.isArray(prescricao.medicamentos) || prescricao.medicamentos.length === 0) {
            throw new Error("A prescrição deve possuir medicamentos.");
        }

        for (const medicamento of prescricao.medicamentos) {

            if (typeof medicamento.nome !== "string" || medicamento.nome.trim().length === 0) {
                throw new Error("Nome de medicamento inválido.");
            }

            if (!Number.isInteger(medicamento.quantidade) ||
                medicamento.quantidade <= 0) {
                throw new Error(`Quantidade inválida para ${medicamento.nome}.`);
            }
        }

        // 2. Inicia a transação

        let client: PoolClient | undefined;

        try {

            client = await pool.connect();

            await client.query("BEGIN");

            // 3. Insere a prescrição

            const resultadoPrescricao = await client.query(`INSERT INTO prescricoes (id_externo, leito_id, data_emissao)
                VALUES ($1, $2, $3)
                ON CONFLICT (id_externo) DO NOTHING
                RETURNING id`,
                [prescricao.id_externo, prescricao.leito_id, prescricao.data_emissao]
            );

            // 4. Verifica se a prescrição já existe

            if (resultadoPrescricao.rowCount === 0) {
                throw new Error("Esta prescrição já foi recebida anteriormente.");
            }

            // 5. Insere os medicamentos da prescrição

            const prescricaoId = resultadoPrescricao.rows[0].id;

            for (const medicamento of prescricao.medicamentos) {

                await client.query(`INSERT INTO itens_prescricao (prescricao_id, nome_medicamento, quantidade)
                    VALUES ($1, $2, $3)`,
                    [prescricaoId, medicamento.nome.trim(), medicamento.quantidade]
                );
            }

            // 6. Confirma a transação

            await client.query("COMMIT");

            return {
                id: prescricaoId,
                id_externo: prescricao.id_externo,
                mensagem: "Prescrição recebida com sucesso."
            };

        } catch (error) {

            // Se algo falhar, desfaz todas as inserções

            if (client) {
                await client.query("ROLLBACK");
            }

            throw error;

        } finally {

            // Devolve a conexão ao pool

            client?.release();
        }
    }
}