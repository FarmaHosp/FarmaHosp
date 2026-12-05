export enum StatusPrescricao {
    PENDENTE = "PENDENTE",
    PARCIALMENTE_DISPENSADA = "PARCIALMENTE_DISPENSADA",
    DISPENSADA = "DISPENSADA",
    RECUSADA = "RECUSADA"
}

export interface PrescricaoExterna {
    id_externo: number;
    leito_id: number;
    data_emissao: string;
    medicamentos: {
        nome: string;
        quantidade: number;
    }[];
}

export interface Prescricao {
    id: number;
    id_externo: number;
    leito_id: number;
    data_emissao: Date;
    data_recebimento: Date;
    status: StatusPrescricao;
}

export interface ItemPrescricao {
    id: number;
    prescricao_id: number;
    medicamento_id: number;
    quantidade: number;
}