"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrescricaoRepository = void 0;
const db_js_1 = require("../../database/db.js");
const prescricao_type_js_1 = require("./prescricao.type.js");
const prescricao_type_js_2 = require("./prescricao.type.js");
class PrescricaoRepository {
    static async listarPrescricoes(status) {
        if (status !== undefined && !Object.values(prescricao_type_js_1.StatusPrescricao).includes(status)) {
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
        const resultado = status ? await db_js_1.pool.query(query, [status]) : await db_js_1.pool.query(query);
        return resultado.rows;
    }
    static async buscarPrescricaoPorId(id) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("ID da prescrição inválido.");
        }
        const resultado = await db_js_1.pool.query(`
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

                WHERE p.id = $1

                GROUP BY p.id
            `, [id]);
        if (resultado.rowCount === 0) {
            throw new Error("Prescrição não encontrada.");
        }
        return resultado.rows[0];
    }
    static async receberPrescricao(prescricao) {
        // 1. Validações dos dados recebidos
        const setorNormalizado = String(prescricao.setor ?? "")
            .trim()
            .toUpperCase()
            .replace(/[\s-]+/g, "_");
        if (!Number.isInteger(prescricao.id_externo) || prescricao.id_externo <= 0) {
            throw new Error("ID externo inválido.");
        }
        if (!Number.isInteger(prescricao.leito_id) || prescricao.leito_id <= 0) {
            throw new Error("ID do leito inválido.");
        }
        if (typeof prescricao.data_emissao !== "string" || Number.isNaN(Date.parse(prescricao.data_emissao))) {
            throw new Error("Data de emissão inválida.");
        }
        if (typeof prescricao.paciente !== "string" || prescricao.paciente.trim().length === 0) {
            throw new Error("Nome do paciente inválido.");
        }
        if (!Object.values(prescricao_type_js_2.SetorEnfermaria).includes(setorNormalizado)) {
            throw new Error("Setor inválido.");
        }
        if (!Array.isArray(prescricao.medicamentos) || prescricao.medicamentos.length === 0) {
            throw new Error("A prescrição deve possuir medicamentos.");
        }
        const idsVistos = new Set();
        for (const medicamento of prescricao.medicamentos) {
            if (!medicamento || typeof medicamento !== "object") {
                throw new Error("Item de medicamento inválido.");
            }
            if (!Number.isInteger(medicamento.id) || medicamento.id <= 0) {
                throw new Error("ID de medicamento inválido.");
            }
            if (!Number.isInteger(medicamento.quantidade) || medicamento.quantidade <= 0) {
                throw new Error(`Quantidade inválida para o medicamento ${medicamento.id}.`);
            }
            if (idsVistos.has(medicamento.id)) {
                throw new Error(`Medicamento ${medicamento.id} repetido na prescrição.`);
            }
            idsVistos.add(medicamento.id);
        }
        const ids = [...idsVistos];
        // 2. Inicia a transação
        let client;
        try {
            client = await db_js_1.pool.connect();
            await client.query("BEGIN");
            // 3. Insere a prescrição (id_externo só evita duplicidade)
            const resultadoPrescricao = await client.query(`INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id_externo) DO NOTHING
             RETURNING id`, [prescricao.id_externo, prescricao.leito_id, prescricao.paciente.trim(),
                setorNormalizado, prescricao.data_emissao]);
            if (resultadoPrescricao.rowCount === 0) {
                throw new Error("Esta prescrição já foi recebida anteriormente.");
            }
            const prescricaoId = resultadoPrescricao.rows[0].id;
            // 4. Busca os medicamentos no banco pelo ID
            const encontrados = await client.query(`SELECT id, nome FROM medicamentos WHERE id = ANY($1::int[])`, [ids]);
            const nomes = new Map(encontrados.rows.map((r) => [Number(r.id), r.nome]));
            const inexistentes = ids.filter((id) => !nomes.has(id));
            if (inexistentes.length > 0) {
                throw new Error(`Medicamento(s) não cadastrado(s): ${inexistentes.join(", ")}.`);
            }
            // 5. Monta os itens da prescrição interna com o nome do banco
            for (const medicamento of prescricao.medicamentos) {
                await client.query(`INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade)
                 VALUES ($1, $2, $3, $4)`, [prescricaoId, medicamento.id, nomes.get(medicamento.id).trim(), medicamento.quantidade]);
            }
            await client.query("COMMIT");
            return {
                id: prescricaoId,
                id_externo: prescricao.id_externo,
                mensagem: "Prescrição recebida com sucesso."
            };
        }
        catch (error) {
            if (client) {
                try {
                    await client.query("ROLLBACK");
                }
                catch { /* conexão já indisponível */ }
            }
            throw error;
        }
        finally {
            client?.release();
        }
    }
}
exports.PrescricaoRepository = PrescricaoRepository;
