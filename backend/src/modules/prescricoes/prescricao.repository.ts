import { PoolClient } from "pg";
import { pool } from "../../database/db.js";
import { PrescricaoExterna } from "./prescricao.type.js";
import { StatusPrescricao } from "./prescricao.type.js";
import { SetorEnfermaria } from "./prescricao.type.js";

export class PrescricaoRepository {

    static async listarPrescricoes(status?: string) {
        if (status !== undefined && !Object.values(StatusPrescricao).includes(status as StatusPrescricao)) {
            throw new Error("Status de prescrisão invalido");
        }

        const query = `
            SELECT
                p.id,
                p.id_externo,
                p.leito_id,
                P.paciente,
                p.setor,
                p.data_emissao,
                p.data_recebimento,
                p.status,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', ip.id,
                            'medicamento_id', ip.medicamento_id,
                            'nome_medicamento', ip.nome_medicamento,
                            'quantidade', ip.quantidade
                        )
                        ORDER BY ip.id
                    ) FILTER (WHERE ip.id IS NOT NULL),
                    '[]'::json
                ) AS medicamentos

            FROM prescricoes p

            LEFT JOIN itens_prescricao ip
                ON ip.prescricao_id = p.id

            ${status ? "WHERE p.status = $1" : ""}

            GROUP BY p.id

            ORDER BY p.data_recebimento DESC
        `;

        const resultado = status ? await pool.query(query, [status]) : await pool.query(query);

        return resultado.rows;
    }


    static async buscarPrescricaoPorId(id: number) {

        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("ID da prescrição inválido.");
        }

        const resultado = await pool.query(
            `
                SELECT
                    p.id,
                    p.id_externo,
                    p.leito_id,
                    P.paciente,
                    p.setor,
                    p.data_emissao,
                    p.data_recebimento,
                    p.status,

                    COALESCE(
                        json_agg(
                            json_build_object(
                                'id', ip.id,
                                'nome_medicamento', ip.nome_medicamento,
                                'quantidade', ip.quantidade
                            )
                            ORDER BY ip.id
                        ) FILTER (WHERE ip.id IS NOT NULL),
                        '[]'::json
                    ) AS medicamentos

                FROM prescricoes p

                LEFT JOIN itens_prescricao ip
                    ON ip.prescricao_id = p.id

                WHERE p.id = $1

                GROUP BY p.id
            `,
            [id]
        );

        if (resultado.rowCount === 0) {
            throw new Error("Prescrição não encontrada.");
        }

        return resultado.rows[0];
    }

    static async receberPrescricao(prescricao: PrescricaoExterna) {
        // 1. Validações dos dados recebidos
        if (!Number.isInteger(prescricao.id_externo) || prescricao.id_externo <= 0) {
            throw new Error("ID externo inválido.");
        }

        if (!Number.isInteger(prescricao.leito_id) || prescricao.leito_id <= 0) {
            throw new Error("ID do leito inválido.");
        }

        if (typeof prescricao.data_emissao !== "string" || Number.isNaN(Date.parse(prescricao.data_emissao))) {
            throw new Error("Data de emissão inválida.");
        }

        if (!Array.isArray(prescricao.medicamentos) || prescricao.medicamentos.length === 0) {
            throw new Error("A prescrição deve possuir medicamentos.");
        }

        if (typeof prescricao.paciente !== "string" || prescricao.paciente.trim().length === 0) {
            throw new Error("Nome do paciente inválido.");
        }

        if (!Object.values(SetorEnfermaria).includes(prescricao.setor)) {
            throw new Error("Setor inválido.");
        }

        for (const medicamento of prescricao.medicamentos) {

            if (!Number.isInteger(medicamento.id) || medicamento.id <= 0) {
                throw new Error(`ID inválido para o medicamento ${medicamento.nome}.`);
            }

            if (typeof medicamento.nome !== "string" || medicamento.nome.trim().length === 0) {
                throw new Error("Nome de medicamento inválido.");
            }

            if (!Number.isInteger(medicamento.quantidade) || medicamento.quantidade <= 0) {
                throw new Error(`Quantidade inválida para ${medicamento.nome}.`);
            }
        }

        // 2. Inicia a transação

        let client: PoolClient | undefined;

        try {

            client = await pool.connect();

            await client.query("BEGIN");

            // 3. Insere a prescrição

            const resultadoPrescricao = await client.query(
                `INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id_externo) DO NOTHING
     RETURNING id`,
                [prescricao.id_externo, prescricao.leito_id, prescricao.paciente.trim(), prescricao.setor, prescricao.data_emissao]
            );

            // 4. Verifica se a prescrição já existe

            if (resultadoPrescricao.rowCount === 0) {
                throw new Error("Esta prescrição já foi recebida anteriormente.");
            }

            // 5. Insere os medicamentos da prescrição

            const prescricaoId = resultadoPrescricao.rows[0].id;

            for (const medicamento of prescricao.medicamentos) {

                await client.query(
                    `INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade)
     VALUES ($1, $2, $3, $4)`,
                    [prescricaoId, medicamento.id, medicamento.nome.trim(), medicamento.quantidade]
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
