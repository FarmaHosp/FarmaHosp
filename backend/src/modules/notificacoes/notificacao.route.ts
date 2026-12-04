import { Router, Request, Response } from "express";
import { notificacaoRepository } from "./notificacao.repository.js";

const router = Router();

// GET /notificacoes -> Lista todas as notificações não lidas para o sininho
router.get("/", async (_req: Request, res: Response) => {
  try {
    const notificacoes = await notificacaoRepository.listarNaoLidas();
    res.status(200).json(notificacoes);
  } catch (erro) {
    console.error("Erro ao listar notificações:", erro);
    res.status(500).json({ erro: "Erro interno ao buscar notificações." });
  }
});

// PATCH /notificacoes/:id/ler -> Marca uma notificação como lida
router.patch("/:id/ler", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ erro: "ID inválido." });
      return;
    }

    const atualizada = await notificacaoRepository.marcarComoLida(id);
    if (!atualizada) {
      res.status(404).json({ erro: "Notificação não encontrada." });
      return;
    }

    res.status(200).json(atualizada);
  } catch (erro) {
    console.error("Erro ao marcar notificação como lida:", erro);
    res.status(500).json({ erro: "Erro interno ao atualizar notificação." });
  }
});

export default router;