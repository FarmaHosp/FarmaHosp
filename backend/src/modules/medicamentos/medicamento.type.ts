export class Medicamento {
    private id: number;
    private nome: string;
    private lote: string;
    private validade: Date;
    private preco: number;
    private estoque: number;

    constructor(id: number, nome: string, lote: string, validade: Date, preco: number, estoque: number) {
        this.id = id;
        this.estoque = estoque;
        this.nome = nome;
        this.lote = lote;
        this.validade = validade;
        this.preco = preco;
    }

    //Getters and Setters
    getId(): number {
        return this.id;
    }

    setId(id: number): void {
        this.id = id;
    }

    getNome(): string {
        return this.nome;
    }

    setNome(nome: string): void {
        this.nome = nome;
    }

    getLote(): string {
        return this.lote;
    }

    setLote(lote: string): void {
        this.lote = lote;
    }

    getValidade(): Date {
        return this.validade;
    }

    setValidade(validade: Date): void {
        this.validade = validade;
    }

    getPreco(): number {
        return this.preco;
    }

    setPreco(preco: number): void {
        this.preco = preco;
    }

    getEstoque(): number {
        return this.estoque;
    }

    setEstoque(estoque: number): void {
        this.estoque = estoque;
    }

}