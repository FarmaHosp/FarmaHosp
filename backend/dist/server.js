"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const initDatabase_1 = require("./database/initDatabase");
const medicamento_route_1 = __importDefault(require("./modules/medicamentos/medicamento.route"));
const funcionario_route_1 = __importDefault(require("./modules/funcionarios/funcionario.route"));
const dispensacao_route_js_1 = require("./modules/dispensacoes/dispensacao.route.js");
const notificacao_route_js_1 = __importDefault(require("./modules/notificacoes/notificacao.route.js"));
const prescricao_route_1 = __importDefault(require("./modules/prescricoes/prescricao.route"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const PORT = process.env.API_PORT;
const app = (0, express_1.default)();
// Middlewares essenciais
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use("/dispensacoes", dispensacao_route_js_1.dispensacaoRouter);
app.use("/medicamentos", medicamento_route_1.default);
app.use("/funcionarios", funcionario_route_1.default);
app.use("/notificacoes", notificacao_route_js_1.default);
app.use("/prescricoes", prescricao_route_1.default);
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
//Função que inicializa as tabelas no banco de dados
async function scriptStarterdDatabase() {
    try {
        await (0, initDatabase_1.inicializarBanco)();
    }
    catch (e) {
        console.log("Error:", e);
    }
}
//scriptStarterdDatabase();
