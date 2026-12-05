import { Router } from "express";
import { dispensacaoRepository } from "./dispensacao.repository.js";

export const dispensacaoRouter = Router();

// Registrar saída de medicamento vinculada ao funcionário
dispensacaoRouter.post("/", async (req, res) => {
    const { funcionario_id, prescricao_id } = req.body || {};

    if (
        !Number.isInteger(funcionario_id) ||
        funcionario_id <= 0 ||
        !Number.isInteger(prescricao_id) ||
        prescricao_id <= 0
    ) {
        return res.status(400).json({
            erro: "funcionario_id e prescricao_id devem ser números inteiros positivos."
        });
    }

    try {
        const dispensacao = await dispensacaoRepository.registrar({
            funcionario_id,
            prescricao_id
        });

        return res.status(201).json(dispensacao);

    } catch (erro: any) {
        const mensagem = erro.message || "Erro ao registrar dispensação.";

        if (mensagem === "Prescrição não encontrada.") {
            return res.status(404).json({ erro: mensagem });
        }

        return res.status(400).json({ erro: mensagem });
    }
});

// Listar histórico completo (funcionário, matrícula, medicamento, data e hora)
dispensacaoRouter.get("/", async (_req, res) => {
  try {
    const historico = await dispensacaoRepository.listarHistorico();
    return res.status(200).json(historico);
  } catch (erro) {
    return res.status(500).json({ erro: "Erro ao buscar histórico de dispensações." });
  }
});

dispensacaoRouter.get("/funcionario/:matricula", async (req, res) => {
  try {
    const historico = await dispensacaoRepository.listarPorMatricula(req.params.matricula);
    return res.status(200).json(historico);
  } catch (erro) {
    return res.status(500).json({ erro: "Erro ao buscar histórico do funcionário." });
  }
});