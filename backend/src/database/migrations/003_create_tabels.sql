-- =========================================
-- 1. ENUM: STATUS DA PRESCRIÇÃO
-- =========================================

CREATE TYPE status_prescricao AS ENUM (
    'PENDENTE',
    'PARCIALMENTE_DISPENSADA',
    'DISPENSADA',
    'RECUSADA'
);


-- =========================================
-- 2. MEDICAMENTOS
-- Cadastro geral e controle de estoque
-- =========================================

CREATE TABLE medicamentos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    lote VARCHAR(100) NOT NULL,
    validade DATE NOT NULL,
    preco NUMERIC(10, 2) NOT NULL CHECK (preco >= 0),
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0)
);


-- =========================================
-- 3. FUNCIONÁRIOS
-- =========================================

CREATE TABLE funcionarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    matricula VARCHAR(100) NOT NULL UNIQUE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    senha VARCHAR(255) NOT NULL
);


-- =========================================
-- 4. PRESCRIÇÕES
-- =========================================

CREATE TABLE prescricoes (
    id SERIAL PRIMARY KEY,
    id_externo INT NOT NULL UNIQUE,
    leito_id INT NOT NULL,
    data_emissao TIMESTAMP NOT NULL,
    data_recebimento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    status status_prescricao NOT NULL DEFAULT 'PENDENTE'
);


-- =========================================
-- 5. ITENS DA PRESCRIÇÃO
-- =========================================

CREATE TABLE itens_prescricao (
    id SERIAL PRIMARY KEY,

    prescricao_id INT NOT NULL
        REFERENCES prescricoes(id),

    nome_medicamento VARCHAR(150) NOT NULL,

    quantidade INT NOT NULL CHECK (quantidade > 0)
);


-- =========================================
-- 6. DISPENSAÇÕES
-- =========================================

CREATE TABLE dispensacoes (
    id SERIAL PRIMARY KEY,

    prescricao_id INT NOT NULL
        REFERENCES prescricoes(id),

    funcionario_id INT
        REFERENCES funcionarios(id),

    valor_total NUMERIC(10, 2) NOT NULL
        CHECK (valor_total >= 0),

    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- 7. ITENS DA DISPENSAÇÃO
-- =========================================
CREATE TABLE dispensacao_itens (
    id SERIAL PRIMARY KEY,

    dispensacao_id INT NOT NULL
        REFERENCES dispensacoes(id)
        ON DELETE CASCADE,

    item_prescricao_id INT NOT NULL
        REFERENCES itens_prescricao(id),

    medicamento_id INT NOT NULL
        REFERENCES medicamentos(id),

    quantidade INT NOT NULL
        CHECK (quantidade > 0),

    preco_unitario NUMERIC(10, 2) NOT NULL
        CHECK (preco_unitario >= 0)
);