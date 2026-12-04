import { Router, Request, Response } from "express";
import { PrescricaoRepository } from "./prescricao.repository";

const prescricaoRouter = Router();

// End point principal
prescricaoRouter.post("/", async (req: Request, res: Response) => {
    try {
        const resultado = await PrescricaoRepository.receberPrescricao(req.body);

        return res.status(201).json(resultado);

    } catch (error) {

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

export default prescricaoRouter;