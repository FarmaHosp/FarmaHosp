export interface CriarDispensacaoInput {
    funcionario_id: number;
    prescricao_id: number;
}

export interface ItemHistoricoDispensacao {
    medicamento_id: number;
    medicamento_nome: string;
    lote: string;
    quantidade: number;
    preco_unitario: number;
}

export interface HistoricoDispensacao {
    dispensacao_id: number;
    prescricao_id: number;
    leito_id: number;
    data_hora: string;
    funcionario_nome: string;
    funcionario_matricula: string;
    valor_total: string;
    medicamentos: ItemHistoricoDispensacao[];
}
