"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Medicamento = void 0;
class Medicamento {
    id;
    nome;
    lote;
    validade;
    preco;
    estoque;
    constructor(id, nome, lote, validade, preco, estoque) {
        this.id = id;
        this.estoque = estoque;
        this.nome = nome;
        this.lote = lote;
        this.validade = validade;
        this.preco = preco;
    }
    //Getters and Setters
    getId() {
        return this.id;
    }
    setId(id) {
        this.id = id;
    }
    getNome() {
        return this.nome;
    }
    setNome(nome) {
        this.nome = nome;
    }
    getLote() {
        return this.lote;
    }
    setLote(lote) {
        this.lote = lote;
    }
    getValidade() {
        return this.validade;
    }
    setValidade(validade) {
        this.validade = validade;
    }
    getPreco() {
        return this.preco;
    }
    setPreco(preco) {
        this.preco = preco;
    }
    getEstoque() {
        return this.estoque;
    }
    setEstoque(estoque) {
        this.estoque = estoque;
    }
}
exports.Medicamento = Medicamento;
