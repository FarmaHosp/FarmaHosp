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

    return resp.status(200).json({
        mensagem: "Login realizado com sucesso.",
        funcionario: {
            id: funcionario.id,
            nome: funcionario.nome,
            matricula: funcionario.matricula
        }
    });
});

export default funcionarioRouter;