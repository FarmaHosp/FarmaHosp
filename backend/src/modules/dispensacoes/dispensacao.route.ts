import { Router } from "express";
import { dispensacaoRepository } from "./dispensacao.repository.js";

export const dispensacaoRouter = Router();

// Registrar saída de medicamento vinculada ao funcionário
dispensacaoRouter.post("/", async (req, res) => {
  const { funcionario_id, leito, itens } = req.body || {};

  if (!funcionario_id || !leito || !Array.isArray(itens) || itens.length === 0) {
    return res.status(400).json({
      erro: "funcionario_id, leito e uma lista de itens são obrigatórios."
    });
  }

  try {
    const dispensacao = await dispensacaoRepository.registrar({
      funcionario_id,
      leito,
      itens
    });
    return res.status(201).json(dispensacao);
  } catch (erro: any) {
    return res.status(400).json({ erro: erro.message || "Erro ao registrar dispensação." });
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