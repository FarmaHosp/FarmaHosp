"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const notificacao_repository_js_1 = require("./notificacao.repository.js");
const router = (0, express_1.Router)();
// GET /notificacoes -> Lista todas as notificações não lidas para o sininho
router.get("/", async (_req, res) => {
    try {
        const notificacoes = await notificacao_repository_js_1.notificacaoRepository.listarNaoLidas();
        res.status(200).json(notificacoes);
    }
    catch (erro) {
        console.error("Erro ao listar notificações:", erro);
        res.status(500).json({ erro: "Erro interno ao buscar notificações." });
    }
});
// PATCH /notificacoes/:id/ler -> Marca uma notificação como lida
router.patch("/:id/ler", async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (isNaN(id)) {
            res.status(400).json({ erro: "ID inválido." });
            return;
        }
        const atualizada = await notificacao_repository_js_1.notificacaoRepository.marcarComoLida(id);
        if (!atualizada) {
            res.status(404).json({ erro: "Notificação não encontrada." });
            return;
        }
        res.status(200).json(atualizada);
    }
    catch (erro) {
        console.error("Erro ao marcar notificação como lida:", erro);
        res.status(500).json({ erro: "Erro interno ao atualizar notificação." });
    }
});
exports.default = router;
