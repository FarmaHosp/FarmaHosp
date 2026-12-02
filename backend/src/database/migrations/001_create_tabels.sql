CREATE IF NOT EXISTS TABLE medicamentos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    lote VARCHAR(100) NOT NULL,
    validade DATE NOT NULL,
    preco NUMERIC(10, 2) NOT NULL,
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0)
);

CREATE IF NOT EXISTS TABLE dispensacoes (
    id SERIAL PRIMARY KEY,
    leito VARCHAR(50) NOT NULL,
    valor_total NUMERIC(10, 2) NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE IF NOT EXISTS TABLE dispensacao_itens (
    id SERIAL PRIMARY KEY,
    dispensacao_id INTEGER NOT NULL REFERENCES dispensacoes(id) ON DELETE CASCADE,
    medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    preco_unitario NUMERIC(10, 2) NOT NULL
);