export enum StatusPrescricao {
    PENDENTE = "PENDENTE",
    PARCIALMENTE_DISPENSADA = "PARCIALMENTE_DISPENSADA",
    DISPENSADA = "DISPENSADA",
    RECUSADA = "RECUSADA"
}

export enum SetorEnfermaria {
    UTI_ADULTO = "UTI_ADULTO",
    CLINICA_MEDICA = "CLINICA_MEDICA",
    EMFERMARIA = "EMFERMARIA"
}

export interface PrescricaoExterna {
    id_externo: number;
    leito_id: number;
    paciente: string;
    setor: SetorEnfermaria;
    data_emissao: string;
    medicamentos: {
        id: number;
        nome: string;
        quantidade: number;
    }[];
}

export interface Prescricao {
    id: number;
    id_externo: number;
    leito_id: number;
    paciente: string;
    setor: SetorEnfermaria;
    data_emissao: Date;
    data_recebimento: Date;
    status: StatusPrescricao;
}

export interface ItemPrescricao {
    id: number;
    prescricao_id: number;
    medicamento_id: number;
    nome_medicamento: string;
    quantidade: number;
}

