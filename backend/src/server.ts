import express from "express";
import cors from "cors";
import { pool } from "./database/db";
import {inicializarBanco} from "./database/initDatabase";
import medicamentoRouter from "./modules/medicamentos/medicamento.route"
import funcionarioRouter from "./modules/funcionarios/funcionario.route";
import { dispensacaoRouter } from "./modules/dispensacoes/dispensacao.route.js";
import notificacaoRoutes from "./modules/notificacoes/notificacao.route.js";
import prescricaoRouter from "./modules/prescricoes/prescricao.route";

import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.API_PORT;
const app = express();

// Middlewares essenciais
app.use(cors());
app.use(express.json());
app.use("/dispensacoes", dispensacaoRouter);

app.use("/medicamentos", medicamentoRouter);

app.use("/funcionarios", funcionarioRouter);

app.use("/notificacoes", notificacaoRoutes);

app.use("/prescricoes", prescricaoRouter);

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});

//Função que inicializa as tabelas no banco de dados
async function scriptStarterdDatabase() {
  try {
    await inicializarBanco();
  } catch(e) {
    console.log("Error:", e);
  }
}

//scriptStarterdDatabase();