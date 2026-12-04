"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prescricao_repository_1 = require("./prescricao.repository");
const prescricaoRouter = (0, express_1.Router)();
// End point principal
prescricaoRouter.post("/", async (req, res) => {
    try {
        const resultado = await prescricao_repository_1.PrescricaoRepository.receberPrescricao(req.body);
        return res.status(201).json(resultado);
    }
    catch (error) {
        const mensagem = error instanceof Error ? error.message : "Erro interno ao receber prescrição.";
        if (mensagem.includes("já foi recebida")) {
            return res.status(409).json({ erro: mensagem });
        }
        return res.status(400).json({ erro: mensagem });
    }
});
// Listar as prescrições
prescricaoRouter.get("/", async (req, res) => {
    try {
        const status = req.query.status;
        if (status !== undefined && typeof status !== "string") {
            return res.status(400).json({ erro: "Parâmetro status inválido." });
        }
        const prescricoes = await prescricao_repository_1.PrescricaoRepository.listarPrescricoes(status);
        return res.status(200).json(prescricoes);
    }
    catch (error) {
        const mensagem = error instanceof Error ? error.message : "Erro ao consultar prescrições.";
        if (mensagem.includes("Status")) {
            return res.status(400).json({ erro: mensagem });
        }
        return res.status(500).json({ erro: mensagem });
    }
});
// Busca por id
prescricaoRouter.get("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const prescricao = await prescricao_repository_1.PrescricaoRepository.buscarPrescricaoPorId(id);
        return res.status(200).json(prescricao);
    }
    catch (error) {
        const mensagem = error instanceof Error ? error.message : "Erro ao consultar prescrição.";
        if (mensagem.includes("não encontrada")) {
            return res.status(404).json({ erro: mensagem });
        }
        if (mensagem.includes("inválido")) {
            return res.status(400).json({ erro: mensagem });
        }
        return res.status(500).json({ erro: mensagem });
    }
});
exports.default = prescricaoRouter;
