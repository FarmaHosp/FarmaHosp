export interface ItemDispensacaoInput {
  medicamento_id: number;
  quantidade: number;
}

export interface CriarDispensacaoInput {
  funcionario_id: number;
  leito: string;
  itens: ItemDispensacaoInput[];
}

export interface HistoricoDispensacao {
  dispensacao_id: number;
  leito: string;
  valor_total: number;
  data_hora: string;
  funcionario_nome: string;
  funcionario_matricula: string;
  medicamento_nome: string;
  quantidade: number;
  preco_unitario: number;
}