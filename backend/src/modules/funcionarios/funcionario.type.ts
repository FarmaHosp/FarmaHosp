export interface Funcionario {
    id: number;
    nome: string;
    matricula: string;
    senha: string;
}

export interface LoginDTO {
    matricula: string;
    senha: string;
}