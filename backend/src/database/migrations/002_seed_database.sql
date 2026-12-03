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

INSERT INTO dispensacoes (leito, valor_total, criado_em) VALUES ('UTI-01', 59.00, '2026-11-28 08:15:00');
INSERT INTO dispensacoes (leito, valor_total, criado_em) VALUES ('UTI-04', 115.50, '2026-11-29 14:30:00');
INSERT INTO dispensacoes (leito, valor_total, criado_em) VALUES ('ENF-202A', 21.10, '2026-11-30 10:05:00');
INSERT INTO dispensacoes (leito, valor_total, criado_em) VALUES ('ENF-305B', 159.50, '2026-12-01 16:45:00');
INSERT INTO dispensacoes (leito, valor_total, criado_em) VALUES ('CC-SALA02', 89.70, '2026-12-02 07:50:00');

-- ==========================================================
-- 4. MASSA DE DADOS: 10 ITENS DISPENSADOS
-- ==========================================================

-- Dispensação 1 (UTI-01 = R$ 59,00)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (1, 1, 6, 2.50);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (1, 4, 2, 22.00);

-- Dispensação 2 (UTI-04 = R$ 115,50)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (2, 8, 2, 38.50);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (2, 13, 4, 9.50);

-- Dispensação 3 (ENF-202A = R$ 21,10)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (3, 2, 10, 1.20);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (3, 6, 1, 6.80);

-- Dispensação 4 (ENF-305B = R$ 159,50)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (4, 24, 2, 64.00);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (4, 25, 1, 31.50);

-- Dispensação 5 (CC-SALA02 = R$ 89,70)
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (5, 14, 2, 29.90);
INSERT INTO dispensacao_itens (dispensacao_id, medicamento_id, quantidade, preco_unitario) VALUES (5, 12, 1, 19.80);



-- Dados iniciais dos farmacêuticos para testes de autenticação no sistema
INSERT INTO funcionarios (nome, matricula, senha) VALUES
('Ana Paula Costa', 'FARM001', '123456'),
('Carlos Eduardo Mendes', 'FARM002', '654321'),
('Mariana Rocha Silva', 'FARM003', 'farm123')
ON CONFLICT (matricula) DO NOTHING;