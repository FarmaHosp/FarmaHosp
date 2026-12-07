-- =========================================
-- TIPOS (ENUMs)
-- Idempotente: ignora se o tipo já existir
-- =========================================

DO $$
BEGIN
    CREATE TYPE status_prescricao AS ENUM (
        'PENDENTE',
        'PARCIALMENTE_DISPENSADA',
        'DISPENSADA',
        'RECUSADA'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE setor_enfermaria AS ENUM (
        'UTI_ADULTO',
        'CLINICA_MEDICA',
        'ENFERMARIA'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;


-- =========================================
-- TABELAS
-- Ordem respeita as chaves estrangeiras
-- =========================================

CREATE TABLE IF NOT EXISTS medicamentos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    lote VARCHAR(100) NOT NULL,
    validade DATE NOT NULL,
    preco NUMERIC(10, 2) NOT NULL,
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0)
);

CREATE TABLE IF NOT EXISTS funcionarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    matricula VARCHAR(100) NOT NULL UNIQUE,
    ativo BOOLEAN DEFAULT TRUE,
    senha VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS prescricoes (
    id SERIAL PRIMARY KEY,
    id_externo INT NOT NULL UNIQUE,
    leito_id INT NOT NULL,
    paciente VARCHAR(150) NOT NULL,
    setor setor_enfermaria NOT NULL,
    data_emissao TIMESTAMP NOT NULL,
    data_recebimento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status status_prescricao NOT NULL DEFAULT 'PENDENTE'
);

CREATE TABLE IF NOT EXISTS itens_prescricao (
    id SERIAL PRIMARY KEY,
    prescricao_id INT NOT NULL REFERENCES prescricoes(id),
    -- Medicamento do catálogo correspondente ao item prescrito
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    nome_medicamento VARCHAR(150) NOT NULL,
    quantidade INT NOT NULL CHECK (quantidade > 0),
    CONSTRAINT uq_item_por_prescricao UNIQUE (prescricao_id, medicamento_id)
);

CREATE TABLE IF NOT EXISTS dispensacoes (
    id SERIAL PRIMARY KEY,
    -- O leito vem da prescrição (prescricoes.leito_id)
    valor_total NUMERIC(10, 2) NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    funcionario_id INTEGER REFERENCES funcionarios(id),
    prescricao_id INTEGER REFERENCES prescricoes(id)
);

CREATE TABLE IF NOT EXISTS dispensacao_itens (
    id SERIAL PRIMARY KEY,
    dispensacao_id INTEGER NOT NULL REFERENCES dispensacoes(id) ON DELETE CASCADE,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    -- Item da prescrição atendido por este item dispensado
    item_prescricao_id INTEGER REFERENCES itens_prescricao(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    preco_unitario NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS notificacoes (
    id SERIAL PRIMARY KEY,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
    mensagem TEXT NOT NULL,
    lido BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);