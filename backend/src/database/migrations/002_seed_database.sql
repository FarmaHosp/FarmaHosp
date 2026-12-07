-- ==========================================================
-- 2. MASSA DE DADOS: MEDICAMENTOS
-- ids 1 e 2: estoque normal | id 3: estoque zerado | id 4: lote vencido
-- ==========================================================

INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Dipirona Sódica 500mg/mL Ampola 2mL', 'LOT-2026A01', '2027-08-15', 2.50, 150);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Insulina Regular 100UI/mL Frasco 10mL', 'LOT-2026L01', '2027-03-15', 42.00, 18);

-- Cenário de bloqueio (RF04): estoque zerado (id 3) e lote vencido (id 4)
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES
('Paracetamol 500mg Comprimido', 'LOT-2026Z01', '2027-06-30', 0.80, 0),
('Amoxicilina 500mg Cápsula', 'LOT-2025V01', '2026-01-31', 1.90, 40);

-- ==========================================================
-- 3. MASSA DE DADOS: 2 DISPENSAÇÕES (AUDITORIA)
-- ==========================================================

-- O leito de cada dispensação vem da prescrição vinculada (seção 5.3)
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (15.00, '2026-11-28 08:15:00');  -- Leito 1
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (42.00, '2026-11-29 14:30:00');  -- Leito 4

-- ==========================================================
-- 4. MASSA DE DADOS: 2 ITENS DISPENSADOS
-- ==========================================================

-- Dispensação 1 (Leito 1 = R$ 15,00)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (1, 1, 6, 2.50);

-- Dispensação 2 (Leito 4 = R$ 42,00)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (2, 2, 1, 42.00);

-- ==========================================================
-- 5. MASSA DE DADOS: 2 PRESCRIÇÕES (vinculadas às dispensações acima)
-- Só roda se as prescrições de teste ainda não existirem.
-- ==========================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM prescricoes WHERE id_externo BETWEEN 1001 AND 1002) THEN
        RETURN;
    END IF;

    -- 5.1 Prescrições já atendidas (uma para cada dispensação de auditoria)
    INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao, status) VALUES
    (1001, 1, 'João Batista Ferreira',     'UTI_ADULTO', '2026-11-28 07:50:00', 'DISPENSADA'),
    (1002, 4, 'Maria das Graças Oliveira', 'UTI_ADULTO', '2026-11-29 14:00:00', 'DISPENSADA');

    -- 5.2 Itens prescritos = itens dispensados (nome igual ao do medicamento;
    --     medicamento_id resolvido pelo nome no catálogo)
    INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade)
    SELECT p.id, m.id, v.nome, v.qtd
    FROM (VALUES
        (1001, 'Dipirona Sódica 500mg/mL Ampola 2mL', 6),
        (1002, 'Insulina Regular 100UI/mL Frasco 10mL', 1)
    ) AS v(id_externo, nome, qtd)
    JOIN prescricoes p ON p.id_externo = v.id_externo
    JOIN medicamentos m ON m.nome = v.nome;

    -- 5.3 Vincula cada dispensação de auditoria à sua prescrição
    --     (o leito da dispensação passa a ser o leito_id da prescrição)
    UPDATE dispensacoes d
    SET prescricao_id = p.id
    FROM (VALUES
        (1, 1001),   -- Leito 1
        (2, 1002)    -- Leito 4
    ) AS v(dispensacao_id, id_externo)
    JOIN prescricoes p ON p.id_externo = v.id_externo
    WHERE d.id = v.dispensacao_id
      AND d.prescricao_id IS NULL;

    -- 5.4 Vincula cada item dispensado ao item da prescrição correspondente
    UPDATE dispensacao_itens di
    SET item_prescricao_id = ip.id
    FROM dispensacoes d, medicamentos m, itens_prescricao ip
    WHERE d.id = di.dispensacao_id
      AND m.id = di.medicamento_id
      AND ip.prescricao_id = d.prescricao_id
      AND ip.nome_medicamento = m.nome
      AND di.item_prescricao_id IS NULL;
END $$;

-- ==========================================================
-- 5.5 CENÁRIO DE BLOQUEIO (RF04): PRESCRIÇÕES PENDENTES
-- Prescrição 3 (id_externo 1003): só itens bloqueados (estoque zerado + lote vencido)
-- Prescrição 4 (id_externo 1004): item disponível + item bloqueado (dispensação parcial)
-- Os ids 3 e 4 valem para banco vazio, com este script rodando uma única vez.
-- ==========================================================

INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao, status) VALUES
(1003, 7, 'Roberto Alves Lima', 'CLINICA_MEDICA', '2026-12-05 09:00:00', 'PENDENTE'),
(1004, 9, 'Helena Souza Prado', 'ENFERMARIA',     '2026-12-05 10:30:00', 'PENDENTE');

INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade) VALUES
(3, 3, 'Paracetamol 500mg Comprimido', 10),
(3, 4, 'Amoxicilina 500mg Cápsula', 15),
(4, 1, 'Dipirona Sódica 500mg/mL Ampola 2mL', 10),
(4, 3, 'Paracetamol 500mg Comprimido', 10);

-- ==========================================================
-- 6. MASSA DE DADOS: NOTIFICAÇÕES DE ESTOQUE BAIXO (<= 20 unidades)
-- Insulina Regular está com 18 unidades; mesma mensagem que o sistema gera.
-- ==========================================================

-- 6.1 Notificação não lida (gerada agora)
INSERT INTO notificacoes (medicamento_id, mensagem, criado_em)
SELECT m.id,
       'ATENÇÃO: ' || m.nome || ' (' || m.lote || ') está com ' || m.estoque ||
       ' unidades em estoque. Recomendação: realizar o pedido de reposição',
       timezone('America/Sao_Paulo', now())
FROM medicamentos m
WHERE m.lote = 'LOT-2026L01'
  AND m.estoque <= 20
  AND NOT EXISTS (
      SELECT 1 FROM notificacoes n
      WHERE n.medicamento_id = m.id AND n.lido = FALSE
  );

-- 6.1b Alerta do medicamento com estoque zerado (Paracetamol, id 3)
INSERT INTO notificacoes (medicamento_id, mensagem, criado_em) VALUES
(3, 'ATENÇÃO: Paracetamol 500mg Comprimido (LOT-2026Z01) está com 0 unidades em estoque. Recomendação: realizar o pedido de reposição', timezone('America/Sao_Paulo', now()));

-- 6.2 Notificação antiga já lida (histórico)
INSERT INTO notificacoes (medicamento_id, mensagem, lido, criado_em)
SELECT m.id,
       'ATENÇÃO: ' || m.nome || ' (' || m.lote || ') está com 20 unidades em estoque. Recomendação: realizar o pedido de reposição',
       TRUE,
       timezone('America/Sao_Paulo', now()) - INTERVAL '1 day'
FROM medicamentos m
WHERE m.lote = 'LOT-2026L01';

-- ==========================================================
-- 7. MASSA DE DADOS: 2 FUNCIONÁRIOS
-- ==========================================================

-- Dados iniciais dos farmacêuticos para testes de autenticação no sistema
INSERT INTO funcionarios (nome, matricula, senha) VALUES
('Ana Paula Costa', 'FARM001', '123456'),
('Carlos Eduardo Mendes', 'FARM002', '654321')
ON CONFLICT (matricula) DO NOTHING;

-- Vincula as dispensações de auditoria a funcionários de teste
-- (o histórico só lista dispensações que tenham funcionário e prescrição)
UPDATE dispensacoes d
SET funcionario_id = f.id
FROM (VALUES
    (1001, 'FARM001'),
    (1002, 'FARM002')
) AS v(id_externo, matricula)
JOIN prescricoes p ON p.id_externo = v.id_externo
JOIN funcionarios f ON f.matricula = v.matricula
WHERE d.prescricao_id = p.id
  AND d.funcionario_id IS NULL;