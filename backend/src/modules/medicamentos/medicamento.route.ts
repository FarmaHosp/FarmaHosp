import { Router } from "express";
import * as repository from "./medicamento.repository.js"

const medicamentoRouter = Router();

// Buscar todos
medicamentoRouter.get("/", async (req, res) => {
    const medicamentos = await repository.listar();
    res.json(medicamentos);
});

// Salvar novo medicamento
medicamentoRouter.post("/", async (req, resp) => {
    const { nome, lote, validade, preco, estoque } = req.body;
    const medicamento = await repository.salvar(nome, lote, new Date(validade), preco, estoque);
    resp.status(201).json(medicamento);
});

//Atualizar medicamento
medicamentoRouter.put("/:id", async (req, resp) => {
    const id = Number(req.params.id);
    const { nome, lote, validade, preco, estoque } = req.body;

    let medicamento = await repository.buscarPorId(id);

    if(!medicamento) {
        resp.status(404).send();
    } else {
        medicamento = await repository.editar(id, nome, lote, new Date(validade), preco, estoque);
    resp.status(201).json(medicamento);
    }
});

//Buscar por nome
medicamentoRouter.get("/buscar", async (req, resp) => {
   const medicamentos = await repository.buscarPorNome(req.query.nome as string);
   return resp.json(medicamentos);
});

// Buscar por id
medicamentoRouter.get("/:id", async (req, resp) => {
    const id = Number(req.params.id) as number;
   const medicamento = await repository.buscarPorId(id);

   if (isNaN(id)) {
      return resp.status(400).json({
         erro: "ID inválido"
      });
   }
   return resp.json(medicamento);
});

// Apagar passando id
medicamentoRouter.delete("/:id", async (req, resp) => {
    const id = Number(req.params.id);
    let medicamento = await repository.buscarPorId(id);
    
    if(!medicamento) {
        resp.status(404).send();
    } else {
        await repository.deletar(Number(req.params.id));
        resp.status(200).send();
    }
});

export default medicamentoRouter;