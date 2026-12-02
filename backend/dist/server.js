"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const db_1 = require("./db");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const PORT = process.env.API_PORT;
const app = (0, express_1.default)();
// Middlewares essenciais
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// Rota de teste
app.get("/", (req, res) => {
    res.send("API FarmaHosp funcionando!");
});
// Testa a conexão com o PostgreSQL ao subir o servidor
db_1.pool.query("SELECT NOW()")
    .then(() => console.log("✅ Conectado ao PostgreSQL com sucesso!"))
    .catch((err) => console.error("❌ Erro ao conectar no PostgreSQL:", err));
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
