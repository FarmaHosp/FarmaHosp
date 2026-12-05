import { pool } from "../../database/db.js";
import {CriarDispensacaoInput, HistoricoDispensacao} from "./dispensacao.type.js";

export const dispensacaoRepository = {
    async registrar(dados: CriarDispensacaoInput) {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // 1. Valida e bloqueia a prescrição
            const prescricaoResult = await client.query(
                `SELECT id, leito_id, status
                 FROM prescricoes
                 WHERE id = $1
                 FOR UPDATE`,
                [dados.prescricao_id]
            );

            const prescricao = prescricaoResult.rows[0];

            if (!prescricao) {
                throw new Error("Prescrição não encontrada.");
            }

            if (
                prescricao.status !== "PENDENTE" &&
                prescricao.status !== "PARCIALMENTE_DISPENSADA"
            ) {
                throw new Error(
                    "Esta prescrição não permite novas dispensações."
                );
            }

            // 2. Verifica se o funcionário existe e está ativo
            const funcionarioResult = await client.query(
                `SELECT id
                 FROM funcionarios
                 WHERE id = $1 AND ativo = TRUE`,
                [dados.funcionario_id]
            );

            if (funcionarioResult.rowCount === 0) {
                throw new Error("Funcionário não encontrado ou inativo.");
            }

            // 3. Busca os itens e calcula quanto ainda falta dispensar
            const itensResult = await client.query(
                `SELECT
                    ip.id,
                    ip.nome_medicamento,
                    ip.quantidade AS quantidade_prescrita,
                    COALESCE(SUM(di.quantidade), 0)::INTEGER AS quantidade_dispensada
                 FROM itens_prescricao ip
                 LEFT JOIN dispensacao_itens di
                    ON di.item_prescricao_id = ip.id
                 LEFT JOIN dispensacoes d
                    ON d.id = di.dispensacao_id
                 WHERE ip.prescricao_id = $1
                 GROUP BY ip.id
                 ORDER BY ip.id`,
                [dados.prescricao_id]
            );

            if (itensResult.rowCount === 0) {
                throw new Error("A prescrição não possui itens.");
            }

            // Armazena os lotes já consultados para evitar
            // contabilizar o mesmo estoque duas vezes.
            const estoqueDisponivel = new Map<number, number>();

            const itensProcessados: {
                item_prescricao_id: number;
                medicamento_id: number;
                quantidade: number;
                preco_unitario: number;
            }[] = [];

            let valorTotal = 0;
            let houveDispensacao = false;
            let todosItensAtendidos = true;

            // 4. Processa cada item da prescrição
            for (const item of itensResult.rows) {
                const restante =
                    Number(item.quantidade_prescrita) -
                    Number(item.quantidade_dispensada);

                if (restante <= 0) {
                    continue;
                }

                // Busca lotes válidos pelo nome, priorizando
                // aqueles com vencimento mais próximo.
                const lotesResult = await client.query(
                    `SELECT id, nome, validade, preco, estoque
                     FROM medicamentos
                     WHERE LOWER(BTRIM(nome)) = LOWER(BTRIM($1))
                       AND estoque > 0
                       AND validade >= CURRENT_DATE
                     ORDER BY validade ASC, id ASC
                     FOR UPDATE`,
                    [item.nome_medicamento]
                );

                let quantidadeRestante = restante;

                for (const lote of lotesResult.rows) {
                    if (quantidadeRestante > 0) {
                        todosItensAtendidos = false;
                    }

                    const medicamentoId = Number(lote.id);

                    // Se esse lote já foi considerado por outro item,
                    // utiliza o saldo atualizado em memória.
                    const estoqueAtual = estoqueDisponivel.has(medicamentoId)
                        ? estoqueDisponivel.get(medicamentoId)!
                        : Number(lote.estoque);

                    if (estoqueAtual <= 0) {
                        continue;
                    }

                    const quantidade = Math.min(
                        estoqueAtual,
                        quantidadeRestante
                    );

                    const precoUnitario = Number(lote.preco);

                    itensProcessados.push({
                        item_prescricao_id: Number(item.id),
                        medicamento_id: medicamentoId,
                        quantidade,
                        preco_unitario: precoUnitario
                    });

                    estoqueDisponivel.set(
                        medicamentoId,
                        estoqueAtual - quantidade
                    );

                    quantidadeRestante -= quantidade;
                    valorTotal += quantidade * precoUnitario;
                    houveDispensacao = true;
                }

                if (quantidadeRestante > 0) {
                    todosItensAtendidos = false;
                } else {
                    // Este item ficará completamente atendido.
                    // O status geral ainda depende dos demais itens.
                }
            }

            // 5. Se não houve disponibilidade, não cria dispensação
            if (!houveDispensacao) {
                await client.query("COMMIT");

                return {
                    mensagem: "Nenhum medicamento disponível para dispensação.",
                    prescricao_id: dados.prescricao_id,
                    status: prescricao.status
                };
            }

            // 6. Cria o registro principal da dispensação
            const dispResult = await client.query(
                `INSERT INTO dispensacoes (
                    prescricao_id,
                    funcionario_id,
                    valor_total,
                    criado_em
                 )
                 VALUES (
                    $1,
                    $2,
                    $3,
                    timezone('America/Sao_Paulo', now())
                 )
                 RETURNING id, prescricao_id, funcionario_id,
                           valor_total,
                           TO_CHAR(criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS criado_em`,
                [
                    dados.prescricao_id,
                    dados.funcionario_id,
                    valorTotal
                ]
            );

            const dispensacao = dispResult.rows[0];

            // 7. Registra os itens e atualiza o estoque
            const alertas: string[] = [];

            for (const item of itensProcessados) {
                await client.query(
                    `INSERT INTO dispensacao_itens (
                        dispensacao_id,
                        item_prescricao_id,
                        medicamento_id,
                        quantidade,
                        preco_unitario
                     )
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        dispensacao.id,
                        item.item_prescricao_id,
                        item.medicamento_id,
                        item.quantidade,
                        item.preco_unitario
                    ]
                );

                const estoqueResult = await client.query(
                    `UPDATE medicamentos
                     SET estoque = estoque - $1
                     WHERE id = $2 AND estoque >= $1
                     RETURNING nome, lote, estoque`,
                    [item.quantidade, item.medicamento_id]
                );

                if (estoqueResult.rowCount === 0) {
                    throw new Error(
                        "O estoque foi alterado durante a dispensação. Tente novamente."
                    );
                }

                const medAtualizado = estoqueResult.rows[0];

                // 7.1 Alerta de estoque baixo (notificações)
                if (medAtualizado.estoque <= 20) {
                    const mensagem =
                        `ATENÇÃO: ${medAtualizado.nome} (${medAtualizado.lote}) ` +
                        `está com ${medAtualizado.estoque} unidades em estoque. ` +
                        `Recomendação: realizar o pedido de reposição`;

                    alertas.push(mensagem);

                    const notifExistente = await client.query(
                        `SELECT id
                         FROM notificacoes
                         WHERE medicamento_id = $1 AND lido = FALSE`,
                        [item.medicamento_id]
                    );

                    if (notifExistente.rows.length === 0) {
                        await client.query(
                            `INSERT INTO notificacoes (medicamento_id, mensagem, criado_em)
                             VALUES ($1, $2, timezone('America/Sao_Paulo', now()))`,
                            [item.medicamento_id, mensagem]
                        );
                    } else {
                        await client.query(
                            `UPDATE notificacoes
                             SET mensagem = $1,
                                 criado_em = timezone('America/Sao_Paulo', now())
                             WHERE id = $2`,
                            [mensagem, notifExistente.rows[0].id]
                        );
                    }
                }
            }

            // 8. Atualiza o status da prescrição
            const statusAtualizado = todosItensAtendidos
                ? "DISPENSADA"
                : "PARCIALMENTE_DISPENSADA";

            await client.query(
                `UPDATE prescricoes
                 SET status = $1
                 WHERE id = $2`,
                [statusAtualizado, dados.prescricao_id]
            );

            await client.query("COMMIT");

            return {
                ...dispensacao,
                leito_id: prescricao.leito_id,
                status_prescricao: statusAtualizado,
                itens: itensProcessados,
                alertas,
                mensagem: "Dispensação realizada com sucesso."
            };

        } catch (erro) {
            await client.query("ROLLBACK");
            throw erro;
        } finally {
            client.release();
        }
    },

    async listarHistorico(): Promise<HistoricoDispensacao[]> {
        const query = `
            SELECT
                d.id AS dispensacao_id,
                d.prescricao_id,
                p.leito_id,
                TO_CHAR(d.criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS data_hora,
                f.nome AS funcionario_nome,
                f.matricula AS funcionario_matricula,
                m.nome AS medicamento_nome,
                di.quantidade,
                di.preco_unitario,
                d.valor_total
            FROM dispensacoes d
            INNER JOIN prescricoes p ON p.id = d.prescricao_id
            INNER JOIN funcionarios f ON f.id = d.funcionario_id
            INNER JOIN dispensacao_itens di ON di.dispensacao_id = d.id
            INNER JOIN medicamentos m ON m.id = di.medicamento_id
            ORDER BY d.criado_em DESC
        `;

        const result = await pool.query(query);
        return result.rows;
    },

    async listarPorMatricula(
        matricula: string
    ): Promise<HistoricoDispensacao[]> {
        const query = `
            SELECT
                d.id AS dispensacao_id,
                d.prescricao_id,
                p.leito_id,
                TO_CHAR(d.criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS data_hora,
                f.nome AS funcionario_nome,
                f.matricula AS funcionario_matricula,
                m.nome AS medicamento_nome,
                di.quantidade,
                di.preco_unitario,
                d.valor_total
            FROM dispensacoes d
            INNER JOIN prescricoes p ON p.id = d.prescricao_id
            INNER JOIN funcionarios f ON f.id = d.funcionario_id
            INNER JOIN dispensacao_itens di ON di.dispensacao_id = d.id
            INNER JOIN medicamentos m ON m.id = di.medicamento_id
            WHERE f.matricula = $1
            ORDER BY d.criado_em DESC
        `;

        const result = await pool.query(query, [matricula]);
        return result.rows;
    }
};