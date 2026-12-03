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
const repository = __importStar(require("./funcionario.repository.js"));
const funcionarioRouter = (0, express_1.Router)();
// Realizar login do farmacêutico
funcionarioRouter.post("/login", async (req, resp) => {
    const { matricula, senha } = req.body;
    if (!matricula || !senha) {
        return resp.status(400).json({ erro: "Matrícula e senha são obrigatórios." });
    }
    const funcionario = await repository.buscarPorMatricula(matricula);
    if (!funcionario || funcionario.senha !== senha) {
        return resp.status(401).json({ erro: "Matrícula ou senha inválidos." });
    }
    if (!funcionario.ativo) {
        return resp.status(403).json({ erro: "Acesso bloqueado. Funcionário desligado do sistema." });
    }
    return resp.status(200).json({
        mensagem: "Login realizado com sucesso.",
        funcionario: {
            id: funcionario.id,
            nome: funcionario.nome,
            matricula: funcionario.matricula
        }
    });
});
// Listar apenas funcionários ativos
funcionarioRouter.get("/", async (_req, resp) => {
    try {
        const funcionarios = await repository.listarAtivos();
        return resp.status(200).json(funcionarios);
    }
    catch (erro) {
        return resp.status(500).json({ erro: "Erro ao listar funcionários." });
    }
});
// Desativar funcionário (Soft Delete - mantém histórico de dispensações)
funcionarioRouter.delete("/:id", async (req, resp) => {
    const id = Number(req.params.id);
    if (isNaN(id)) {
        return resp.status(400).json({ erro: "ID inválido." });
    }
    try {
        const desativado = await repository.desativar(id);
        if (!desativado) {
            return resp.status(404).json({ erro: "Funcionário não encontrado ou já desativado." });
        }
        return resp.status(200).json({ mensagem: "Funcionário desativado com sucesso. Histórico preservado." });
    }
    catch (erro) {
        return resp.status(500).json({ erro: "Erro ao desativar funcionário." });
    }
});
exports.default = funcionarioRouter;
