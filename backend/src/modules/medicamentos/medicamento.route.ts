import { Router } from "express";
import * as repository from "./medicamento.repository.js"

const medicamentoRouter = Router();

// Buscar todos
medicamentoRouter.get("/", async (req, res) => {
    try {
        const medicamentos = await repository.listar();
        res.json(medicamentos);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao listar medicamentos." });
    }
});

// Salvar novo medicamento
medicamentoRouter.post("/", async (req, resp) => {
    try {
        const { nome, lote, validade, preco, estoque } = req.body;
        const medicamento = await repository.salvar(nome, lote, new Date(validade), preco, estoque);
        resp.status(201).json(medicamento);
    } catch (erro) {
        console.error(erro);
        resp.status(500).json({ erro: "Erro ao salvar medicamento." });
    }
});

//Atualizar medicamento
medicamentoRouter.put("/:id", async (req, resp) => {
    try {
        const id = Number(req.params.id);
        const { nome, lote, validade, preco, estoque } = req.body;

        let medicamento = await repository.buscarPorId(id);

        if(!medicamento) {
            resp.status(404).send();
        } else {
            medicamento = await repository.editar(id, nome, lote, new Date(validade), preco, estoque);
            resp.status(201).json(medicamento);
        }
    } catch (erro) {
        console.error(erro);
        resp.status(500).json({ erro: "Erro ao atualizar medicamento." });
    }
});

//Buscar por nome
medicamentoRouter.get("/buscar", async (req, resp) => {
    try {
        const medicamentos = await repository.buscarPorNome(req.query.nome as string);
        return resp.json(medicamentos);
    } catch (erro) {
        console.error(erro);
        return resp.status(500).json({ erro: "Erro ao buscar medicamentos por nome." });
    }
});

// Buscar por id
medicamentoRouter.get("/:id", async (req, resp) => {
    try {
        const id = Number(req.params.id) as number;
        const medicamento = await repository.buscarPorId(id);

        if (isNaN(id)) {
            return resp.status(400).json({
                erro: "ID inválido"
            });
        }
        return resp.json(medicamento);
    } catch (erro) {
        console.error(erro);
        return resp.status(500).json({ erro: "Erro ao buscar medicamento." });
    }
});

// Apagar passando id
medicamentoRouter.delete("/:id", async (req, resp) => {
    try {
        const id = Number(req.params.id);
        let medicamento = await repository.buscarPorId(id);

        if(!medicamento) {
            resp.status(404).send();
        } else {
            await repository.deletar(Number(req.params.id));
            resp.status(200).send();
        }
    } catch (erro) {
        console.error(erro);
        resp.status(500).json({ erro: "Erro ao apagar medicamento." });
    }
});

export default medicamentoRouter;