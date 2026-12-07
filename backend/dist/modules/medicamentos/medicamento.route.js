"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const repository = __importStar(require("./medicamento.repository.js"));
const medicamentoRouter = (0, express_1.Router)();
// Buscar todos
medicamentoRouter.get("/", async (req, res) => {
    try {
        const medicamentos = await repository.listar();
        res.json(medicamentos);
    }
    catch (erro) {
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
    }
    catch (erro) {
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
        if (!medicamento) {
            resp.status(404).send();
        }
        else {
            medicamento = await repository.editar(id, nome, lote, new Date(validade), preco, estoque);
            resp.status(201).json(medicamento);
        }
    }
    catch (erro) {
        console.error(erro);
        resp.status(500).json({ erro: "Erro ao atualizar medicamento." });
    }
});
//Buscar por nome
medicamentoRouter.get("/buscar", async (req, resp) => {
    try {
        const medicamentos = await repository.buscarPorNome(req.query.nome);
        return resp.json(medicamentos);
    }
    catch (erro) {
        console.error(erro);
        return resp.status(500).json({ erro: "Erro ao buscar medicamentos por nome." });
    }
});
// Buscar por id
medicamentoRouter.get("/:id", async (req, resp) => {
    try {
        const id = Number(req.params.id);
        const medicamento = await repository.buscarPorId(id);
        if (isNaN(id)) {
            return resp.status(400).json({
                erro: "ID inválido"
            });
        }
        return resp.json(medicamento);
    }
    catch (erro) {
        console.error(erro);
        return resp.status(500).json({ erro: "Erro ao buscar medicamento." });
    }
});
// Apagar passando id
medicamentoRouter.delete("/:id", async (req, resp) => {
    try {
        const id = Number(req.params.id);
        let medicamento = await repository.buscarPorId(id);
        if (!medicamento) {
            resp.status(404).send();
        }
        else {
            await repository.deletar(Number(req.params.id));
            resp.status(200).send();
        }
    }
    catch (erro) {
        console.error(erro);
        resp.status(500).json({ erro: "Erro ao apagar medicamento." });
    }
});
exports.default = medicamentoRouter;
