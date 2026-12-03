import express from "express";
import cors from "cors";
import { pool } from "./database/db";
import {inicializarBanco} from "./database/initDatabase";
import medicamentoRouter from "./modules/medicamentos/medicamento.route"
import funcionarioRouter from "./modules/funcionarios/funcionario.route";

import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.API_PORT;
const app = express();

// Middlewares essenciais
app.use(cors());
app.use(express.json());

app.use("/medicamentos", medicamentoRouter);

app.use("/funcionarios", funcionarioRouter)

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});

//Função que inicializa as tabelas no banco de dados
async function scriptStarterdDatabase() {
  await inicializarBanco();
}

scriptStarterdDatabase();