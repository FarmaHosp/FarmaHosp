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
        const mensagem = error instanceof Error
            ? error.message
            : "Erro interno ao receber prescrição.";
        if (mensagem.includes("já foi recebida")) {
            return res.status(409).json({
                erro: mensagem
            });
        }
        return res.status(400).json({
            erro: mensagem
        });
    }
});
exports.default = prescricaoRouter;
