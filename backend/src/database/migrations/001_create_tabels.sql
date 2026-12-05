CREATE TABLE IF NOT EXISTS medicamentos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    lote VARCHAR(100) NOT NULL,
    validade DATE NOT NULL,
    preco NUMERIC(10, 2) NOT NULL,
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0)
);

CREATE TABLE IF NOT EXISTS dispensacoes (
    id SERIAL PRIMARY KEY,
    leito VARCHAR(50) NOT NULL,
    valor_total NUMERIC(10, 2) NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dispensacao_itens (
    id SERIAL PRIMARY KEY,
    dispensacao_id INTEGER NOT NULL REFERENCES dispensacoes(id) ON DELETE CASCADE,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    preco_unitario NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS funcionarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    matricula VARCHAR(100) NOT NULL UNIQUE,
    ativo BOOLEAN DEFAULT TRUE,
    senha VARCHAR(80) NOT NULL
);

-- adicionando na tabela dispensacoes
ALTER TABLE dispensacoes
ADD COLUMN IF NOT EXISTS funcionario_id INTEGER REFERENCES funcionarios(id);

ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS ativo BOOLEAN DEFAULT TRUE;


CREATE TABLE IF NOT EXISTS notificacoes(
    id SERIAL PRIMARY KEY,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
    mensagem TEXT NOT NULL,
    lido BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP

);


-- =========================================
-- PRESCRIÇÕES (incorporado do antigo 003)
-- Idempotente: pode rodar em banco novo ou já existente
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

CREATE TABLE IF NOT EXISTS prescricoes (
    
    id SERIAL PRIMARY KEY,
    id_externo INT NOT NULL UNIQUE,
    paciente VARCHAR(150) NOT NULL,
    setor setor_enfermaria NOT NULL,
    leito_id INT NOT NULL,
    data_emissao TIMESTAMP NOT NULL,
    data_recebimento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status status_prescricao NOT NULL DEFAULT 'PENDENTE'
);

CREATE TABLE IF NOT EXISTS itens_prescricao (
    id SERIAL PRIMARY KEY,
    prescricao_id INT NOT NULL REFERENCES prescricoes(id),
    nome_medicamento VARCHAR(150) NOT NULL,
    quantidade INT NOT NULL CHECK (quantidade > 0)
);

-- Dispensação passa a ser vinculada a uma prescrição.
-- prescricao_id fica opcional para não quebrar registros antigos.
ALTER TABLE dispensacoes
ADD COLUMN IF NOT EXISTS prescricao_id INTEGER REFERENCES prescricoes(id);

-- O leito agora vem da prescrição (prescricoes.leito_id),
-- então a coluna antiga deixa de ser obrigatória.
ALTER TABLE dispensacoes
ALTER COLUMN leito DROP NOT NULL;

-- Cada item dispensado aponta para o item da prescrição atendido.
ALTER TABLE dispensacao_itens
ADD COLUMN IF NOT EXISTS item_prescricao_id INTEGER REFERENCES itens_prescricao(id);

-- Campo de senha ampliado (igual ao antigo 003)
ALTER TABLE funcionarios
ALTER COLUMN senha TYPE VARCHAR(255);
