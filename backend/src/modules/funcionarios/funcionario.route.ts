import { Router } from "express";
import * as repository from "./funcionario.repository.js";
import { LoginDTO } from "./funcionario.type.js";

const funcionarioRouter = Router();

// Realizar login do farmacêutico
funcionarioRouter.post("/login", async (req, resp) => {
    const { matricula, senha }: LoginDTO = req.body;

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
    } catch (erro) {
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
    } catch (erro) {
        return resp.status(500).json({ erro: "Erro ao desativar funcionário." });
    }
});

export default funcionarioRouter;