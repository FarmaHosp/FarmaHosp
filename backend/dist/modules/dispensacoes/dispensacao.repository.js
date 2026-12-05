"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dispensacaoRepository = void 0;
const db_js_1 = require("../../database/db.js");
exports.dispensacaoRepository = {
    async registrar(dados) {
        const client = await db_js_1.pool.connect();
        try {
            await client.query("BEGIN");
            let valorTotal = 0;
            const itensProcessados = [];
            // 1. Valida estoque e calcula o valor total de cada medicamento
            for (const item of dados.itens) {
                const medResult = await client.query("SELECT id, nome, preco, estoque FROM medicamentos WHERE id = $1 FOR UPDATE", [item.medicamento_id]);
                const medicamento = medResult.rows[0];
                if (!medicamento) {
                    throw new Error(`Medicamento ID ${item.medicamento_id} não encontrado.`);
                }
                if (medicamento.estoque < item.quantidade) {
                    throw new Error(`Estoque insuficiente para ${medicamento.nome}. Disponível: ${medicamento.estoque}`);
                }
                const precoUnitario = Number(medicamento.preco);
                valorTotal += precoUnitario * item.quantidade;
                itensProcessados.push({
                    medicamento_id: item.medicamento_id,
                    quantidade: item.quantidade,
                    preco_unitario: precoUnitario
                });
            }
            // 2. Cria o registro principal da dispensação já gravando no horário oficial do Brasil
            const dispResult = await client.query(`INSERT INTO dispensacoes (funcionario_id, leito, valor_total, criado_em)
         VALUES ($1, $2, $3, timezone('America/Sao_Paulo', now()))
         RETURNING id, funcionario_id, leito, valor_total, TO_CHAR(criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS criado_em`, [dados.funcionario_id, dados.leito, valorTotal]);
            const dispensacao = dispResult.rows[0];
            // 3. Salva os itens retirados e dá baixa no estoque
            const alertas = [];
            for (const item of itensProcessados) {
                await client.query(`INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario)
     VALUES ($1, $2, $3, $4)`, [dispensacao.id, item.medicamento_id, item.quantidade, item.preco_unitario]);
                const medAtualizadoResult = await client.query("UPDATE medicamentos SET estoque = estoque - $1 WHERE id = $2 RETURNING nome, lote, estoque", [item.quantidade, item.medicamento_id]);
                const medAtualizado = medAtualizadoResult.rows[0];
                if (medAtualizado.estoque <= 20) {
                    const mensagem = `ATENÇÃO: ${medAtualizado.nome} (${medAtualizado.lote}) está com ${medAtualizado.estoque} unidades em estoque.
          Recomendação: realizar o pedido de reposição`;
                    alertas.push(mensagem);
                    const notifExistente = await client.query("SELECT id FROM notificacoes WHERE medicamento_id = $1 AND lido = FALSE", [item.medicamento_id]);
                    if (notifExistente.rows.length === 0) {
                        await client.query(`INSERT INTO notificacoes (medicamento_id, mensagem, criado_em)
                VALUES ($1, $2, timezone('America/Sao_Paulo', now()))`, [item.medicamento_id, mensagem]);
                    }
                    else {
                        await client.query(`UPDATE notificacoes SET mensagem = $1, criado_em = timezone('America/Sao_Paulo', now())
                WHERE id = $2`, [mensagem, notifExistente.rows[0].id]);
                    }
                }
                ;
            }
            await client.query("COMMIT");
            // spread operator (...) Ele serve para (copiar) todas as propriedades de um objeto (ou elementos de um array) para dentro de outro objeto novo
            return { ...dispensacao, alertas };
        }
        catch (erro) {
            await client.query("ROLLBACK");
            throw erro;
        }
        finally {
            client.release();
        }
    },
    async listarHistorico() {
        const query = `
      SELECT 
        d.id AS dispensacao_id,
        d.leito,
        TO_CHAR(d.criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS data_hora,
        f.nome AS funcionario_nome,
        f.matricula AS funcionario_matricula,
        m.nome AS medicamento_nome,
        di.quantidade,
        di.preco_unitario,
        d.valor_total
      FROM dispensacoes d
      INNER JOIN funcionarios f ON f.id = d.funcionario_id
      INNER JOIN dispensacao_itens di ON di.dispensacao_id = d.id
      INNER JOIN medicamentos m ON m.id = di.medicamento_id
      ORDER BY d.criado_em DESC
    `;
        const result = await db_js_1.pool.query(query);
        return result.rows;
    },
    async listarPorMatricula(matricula) {
        const query = `
      SELECT 
        d.id AS dispensacao_id,
        d.leito,
        TO_CHAR(d.criado_em, 'DD/MM/YYYY, HH24:MI:SS') AS data_hora,
        f.nome AS funcionario_nome,
        f.matricula AS funcionario_matricula,
        m.nome AS medicamento_nome,
        di.quantidade,
        di.preco_unitario,
        d.valor_total
      FROM dispensacoes d
      INNER JOIN funcionarios f ON f.id = d.funcionario_id
      INNER JOIN dispensacao_itens di ON di.dispensacao_id = d.id
      INNER JOIN medicamentos m ON m.id = di.medicamento_id
      WHERE f.matricula = $1
      ORDER BY d.criado_em DESC
    `;
        const result = await db_js_1.pool.query(query, [matricula]);
        return result.rows;
    }
};
