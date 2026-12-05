export enum StatusPrescricao {
    PENDENTE = "PENDENTE",
    PARCIALMENTE_DISPENSADA = "PARCIALMENTE_DISPENSADA",
    DISPENSADA = "DISPENSADA",
    RECUSADA = "RECUSADA"
}

export enum SetorEmfermaria {
    UTI_ADULTO = "UTI ADULTO",
    CLINICA_MEDICA = "CLINICA MEDICA",
    ENFERMARIA = "ENFERMARIA"
}

export interface PrescricaoExterna {
    id_externo: number;
    leito_id: number;
    paciente: string; 
    setor: SetorEmfermaria;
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
    paciente: string;
    setor: SetorEmfermaria;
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
