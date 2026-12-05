export interface CriarDispensacaoInput {
    funcionario_id: number;
    prescricao_id: number;
}

export interface HistoricoDispensacao {
    dispensacao_id: number;
    prescricao_id: number;
    leito_id: number;
    valor_total: number;
    data_hora: string;
    funcionario_nome: string;
    funcionario_matricula: string;
    medicamento_nome: string;
    quantidade: number;
    preco_unitario: number;
}