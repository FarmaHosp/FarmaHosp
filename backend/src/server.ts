import express from "express";
import cors from "cors";
import { pool } from "./database/db";
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.API_PORT;
const app = express();

// Middlewares essenciais
app.use(cors());
app.use(express.json());

// Rota de teste
app.get("/", (req, res) => {
  res.send("API FarmaHosp funcionando!");
});

// Testa a conexão com o PostgreSQL ao subir o servidor
pool.query("SELECT NOW()")
  .then(() => console.log("✅ Conectado ao PostgreSQL com sucesso!"))
  .catch((err) => console.error("❌ Erro ao conectar no PostgreSQL:", err));

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});