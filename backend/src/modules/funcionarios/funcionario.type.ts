export interface Funcionario {
    id: number;
    nome: string;
    matricula: string;
    senha: string;
    ativo: boolean;
}

export interface LoginDTO {
    matricula: string;
    senha: string;
}