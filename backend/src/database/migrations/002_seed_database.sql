INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Dipirona Sódica 500mg/mL Ampola 2mL', 'LOT-2026A01', '2027-08-15', 2.50, 150);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Paracetamol 750mg Comprimido', 'LOT-2026A02', '2027-11-20', 1.20, 300);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Omeprazol 40mg Frasco-Ampola', 'LOT-2026A03', '2027-06-30', 14.90, 80);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Ceftriaxona Sódica 1g IV', 'LOT-2026B01', '2027-09-10', 22.00, 65);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Ondansetrona 2mg/mL Ampola 2mL', 'LOT-2026B02', '2028-01-15', 4.75, 120);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Soro Fisiológico 0,9% Bolsa 500mL', 'LOT-2026C01', '2027-12-01', 6.80, 200);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Ringer Lactato Bolsa 500mL', 'LOT-2026C02', '2027-10-18', 7.90, 140);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Enoxaparina Sódica 40mg/0,4mL Seringa', 'LOT-2026D01', '2027-05-22', 38.50, 45);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Heparina Sódica 5000UI/0,25mL', 'LOT-2026D02', '2027-07-19', 18.40, 70);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Tramadol Cloridrato 50mg/mL Ampola', 'LOT-2026E01', '2027-09-25', 6.30, 90);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Morfina Sulfato 10mg/mL Ampola 1mL', 'LOT-2026E02', '2027-04-30', 11.20, 35);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Fentanila 0,05mg/mL Ampola 10mL', 'LOT-2026E03', '2027-08-12', 19.80, 40);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Midazolam 5mg/mL Ampola 3mL', 'LOT-2026F01', '2027-06-14', 9.50, 55);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Propofol 10mg/mL Frasco 20mL', 'LOT-2026F02', '2027-03-28', 29.90, 30);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Noradrenalina 2mg/mL Ampola 4mL', 'LOT-2026G01', '2027-07-05', 16.70, 60);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Adrenalina 1mg/mL Ampola 1mL', 'LOT-2026G02', '2028-02-10', 3.90, 110);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Atropina Sulfato 0,25mg/mL Ampola', 'LOT-2026G03', '2027-11-11', 2.80, 95);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Amiodarona 50mg/mL Ampola 3mL', 'LOT-2026H01', '2027-09-02', 8.60, 50);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Furosemida 10mg/mL Ampola 2mL', 'LOT-2026H02', '2027-10-30', 2.15, 180);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Hidrocortisona 100mg Frasco-Ampola', 'LOT-2026I01', '2027-08-24', 12.40, 75);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Dexametasona 4mg/mL Ampola 2,5mL', 'LOT-2026I02', '2027-12-19', 3.40, 130);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Metoclopramida 5mg/mL Ampola 2mL', 'LOT-2026J01', '2028-01-08', 1.95, 160);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Buscopan Composto Ampola 5mL', 'LOT-2026J02', '2027-06-21', 5.60, 85);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Meropenem 1g Frasco-Ampola IV', 'LOT-2026K01', '2027-05-17', 64.00, 25);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Vancomicina 500mg Frasco-Ampola', 'LOT-2026K02', '2027-07-29', 31.50, 40);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Piperacilina + Tazobactam 4,5g', 'LOT-2026K03', '2027-04-12', 48.90, 32);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Insulina Regular 100UI/mL Frasco 10mL', 'LOT-2026L01', '2027-03-15', 42.00, 18);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Glicose 50% Ampola 10mL', 'LOT-2026L02', '2028-03-01', 1.80, 220);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Cloreto de Potássio 19,1% Ampola 10mL', 'LOT-2026M01', '2027-11-05', 2.30, 145);

-- Cenário de Bloqueio 1: Estoque Zerado (Lote válido, mas saldo = 0)
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Albumina Humana 20% Frasco 50mL', 'LOT-2026Z01', '2027-09-30', 185.00, 0);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Imunoglobulina Humana 5g IV', 'LOT-2026Z02', '2027-08-20', 920.00, 0);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Alteplase 50mg Frasco-Ampola', 'LOT-2026Z03', '2027-10-10', 1450.00, 0);

-- Cenário de Bloqueio 2: Lote Vencido (Com saldo positivo, mas validade expirada)
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Amoxicilina + Clavulanato 1g IV', 'LOT-2025V01', '2026-08-10', 27.50, 50);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Cetoprofeno 100mg Frasco-Ampola', 'LOT-2025V02', '2026-10-15', 8.90, 42);
INSERT INTO medicamentos (nome, lote, validade, preco, estoque) VALUES ('Diazepam 5mg/mL Ampola 2mL', 'LOT-2025V03', '2026-06-01', 3.70, 60);

-- ==========================================================
-- 3. MASSA DE DADOS: 5 DISPENSAÇÕES (AUDITORIA)
-- ==========================================================

-- O leito de cada dispensação vem da prescrição vinculada (seção 5.3)
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (59.00,  '2026-11-28 08:15:00');  -- Leito 1
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (115.00, '2026-11-29 14:30:00');  -- Leito 4
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (18.80,  '2026-11-30 10:05:00');  -- Leito 202
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (159.50, '2026-12-01 16:45:00');  -- Leito 305
INSERT INTO dispensacoes (valor_total, criado_em) VALUES (79.60,  '2026-12-02 07:50:00');  -- Leito 2

-- ==========================================================
-- 4. MASSA DE DADOS: 10 ITENS DISPENSADOS
-- ==========================================================

-- Dispensação 1 (Leito 1 = R$ 59,00)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (1, 1, 6, 2.50);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (1, 4, 2, 22.00);

-- Dispensação 2 (Leito 4 = R$ 115,00)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (2, 8, 2, 38.50);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (2, 13, 4, 9.50);

-- Dispensação 3 (Leito 202 = R$ 18,80)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (3, 2, 10, 1.20);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (3, 6, 1, 6.80);

-- Dispensação 4 (Leito 305 = R$ 159,50)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (4, 24, 2, 64.00);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (4, 25, 1, 31.50);

-- Dispensação 5 (Leito 2 = R$ 79,60)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (5, 14, 2, 29.90);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (5, 12, 1, 19.80);



-- ==========================================================
-- 5. MASSA DE DADOS: PRESCRIÇÕES (vinculadas às dispensações acima)
-- Só roda se as prescrições de teste ainda não existirem.
-- ==========================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM prescricoes WHERE id_externo BETWEEN 1001 AND 1008) THEN
        RETURN;
    END IF;

    -- 5.1 Prescrições já atendidas (uma para cada dispensação de auditoria)
    INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao, status) VALUES
    (1001,   1, 'João Batista Ferreira',     'UTI_ADULTO',     '2026-11-28 07:50:00', 'DISPENSADA'),
    (1002,   4, 'Maria das Graças Oliveira', 'UTI_ADULTO',     '2026-11-29 14:00:00', 'DISPENSADA'),
    (1003, 202, 'Antônio Carlos Souza',      'ENFERMARIA',     '2026-11-30 09:40:00', 'DISPENSADA'),
    (1004, 305, 'Francisca Lima Santos',     'ENFERMARIA',     '2026-12-01 16:20:00', 'DISPENSADA'),
    (1005,   2, 'Raimundo Nonato Alves',     'CLINICA_MEDICA', '2026-12-02 07:20:00', 'DISPENSADA');

    -- 5.2 Itens prescritos = itens dispensados (nome igual ao do medicamento;
    --     medicamento_id resolvido pelo nome no catálogo)
    INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade)
    SELECT p.id, m.id, v.nome, v.qtd
    FROM (VALUES
        (1001, 'Dipirona Sódica 500mg/mL Ampola 2mL', 6),
        (1001, 'Ceftriaxona Sódica 1g IV', 2),
        (1002, 'Enoxaparina Sódica 40mg/0,4mL Seringa', 2),
        (1002, 'Midazolam 5mg/mL Ampola 3mL', 4),
        (1003, 'Paracetamol 750mg Comprimido', 10),
        (1003, 'Soro Fisiológico 0,9% Bolsa 500mL', 1),
        (1004, 'Meropenem 1g Frasco-Ampola IV', 2),
        (1004, 'Vancomicina 500mg Frasco-Ampola', 1),
        (1005, 'Propofol 10mg/mL Frasco 20mL', 2),
        (1005, 'Fentanila 0,05mg/mL Ampola 10mL', 1)
    ) AS v(id_externo, nome, qtd)
    JOIN prescricoes p ON p.id_externo = v.id_externo
    JOIN medicamentos m ON m.nome = v.nome;

    -- 5.3 Vincula cada dispensação de auditoria à sua prescrição
    --     (o leito da dispensação passa a ser o leito_id da prescrição)
    UPDATE dispensacoes d
    SET prescricao_id = p.id
    FROM (VALUES
        (1, 1001),   -- Leito 1
        (2, 1002),   -- Leito 4
        (3, 1003),   -- Leito 202
        (4, 1004),   -- Leito 305
        (5, 1005)    -- Leito 2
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

    -- 5.5 Prescrições PENDENTES para testar a dispensação
    INSERT INTO prescricoes (id_externo, leito_id, paciente, setor, data_emissao, status) VALUES
    (1006, 7, 'Teresinha de Jesus Rocha', 'CLINICA_MEDICA', '2026-12-04 08:00:00', 'PENDENTE'),   -- atendível normalmente
    (1007, 8, 'Sebastião Pereira Gomes',  'UTI_ADULTO',     '2026-12-04 08:10:00', 'PENDENTE'),   -- Bloqueio 1: estoque zerado
    (1008, 9, 'Luzia Aparecida Martins',  'ENFERMARIA',     '2026-12-04 08:20:00', 'PENDENTE');   -- Bloqueio 2: lote vencido

    INSERT INTO itens_prescricao (prescricao_id, medicamento_id, nome_medicamento, quantidade)
    SELECT p.id, m.id, v.nome, v.qtd
    FROM (VALUES
        (1006, 'Dipirona Sódica 500mg/mL Ampola 2mL', 10),
        (1006, 'Soro Fisiológico 0,9% Bolsa 500mL', 2),
        (1007, 'Albumina Humana 20% Frasco 50mL', 1),
        (1008, 'Diazepam 5mg/mL Ampola 2mL', 2)
    ) AS v(id_externo, nome, qtd)
    JOIN prescricoes p ON p.id_externo = v.id_externo
    JOIN medicamentos m ON m.nome = v.nome;
END $$;

-- ==========================================================
-- 6. MASSA DE DADOS: NOTIFICAÇÃO DE ESTOQUE BAIXO (<= 20 unidades)
-- Insulina Regular está com 18 unidades; mesma mensagem que o sistema gera.
-- ==========================================================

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

-- Dados iniciais dos farmacêuticos para testes de autenticação no sistema
INSERT INTO funcionarios (nome, matricula, senha) VALUES
('Ana Paula Costa', 'FARM001', '123456'),
('Carlos Eduardo Mendes', 'FARM002', '654321'),
('Mariana Rocha Silva', 'FARM003', 'farm123')
ON CONFLICT (matricula) DO NOTHING;

-- Vincula as dispensações de auditoria a funcionários de teste
-- (o histórico só lista dispensações que tenham funcionário e prescrição)
UPDATE dispensacoes d
SET funcionario_id = f.id
FROM (VALUES
    (1001, 'FARM001'),
    (1002, 'FARM002'),
    (1003, 'FARM003'),
    (1004, 'FARM001'),
    (1005, 'FARM002')
) AS v(id_externo, matricula)
JOIN prescricoes p ON p.id_externo = v.id_externo
JOIN funcionarios f ON f.matricula = v.matricula
WHERE d.prescricao_id = p.id
  AND d.funcionario_id IS NULL;