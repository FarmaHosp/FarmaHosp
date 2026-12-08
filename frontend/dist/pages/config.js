// ============================================================
// config.ts - Configurações CENTRAIS do front-end (FarmaHosp)
// ALTERAÇÃO (arquivo novo): antes, a URL da API estava copiada dentro de
// prescricoes.ts e dispensacaoHoje.ts. Agora ela existe em UM lugar só:
// se o endereço do back-end mudar, basta editar este arquivo.
// Onde colocar: src/pages/config.ts (vira dist/pages/config.js)
// ============================================================
// Endereço base do back-end (hospedado no Render)
export const API_BASE = "https://farmahosp-bh74.onrender.com";
// Rotas da API usadas pelo front
export const API_PRESCRICOES = `${API_BASE}/prescricoes`;
export const API_DISPENSACOES = `${API_BASE}/dispensacoes`;
export const API_LOGIN = `${API_BASE}/funcionarios/login`;
// Chave onde a sessão do usuário logado é guardada no navegador
export const CHAVE_SESSAO = "farmahosp_usuario_logado";
// Páginas usadas nos redirecionamentos
export const ROTA_LOGIN = "./index.html";
export const ROTA_INICIO = "./inicio.html";
// ALTERAÇÃO: o Render (plano gratuito) "dorme" quando fica parado e a primeira
// requisição pode demorar. Esta função faz um "toque" no servidor assim que a
// tela de login abre, para ele já estar acordado quando o usuário clicar em Entrar.
// "no-cors" porque não precisamos ler a resposta, só acordar o servidor.
export function acordarServidor() {
    fetch(API_BASE, { mode: "no-cors" }).catch(() => {
        // Se falhar, tudo bem: o login tratará o erro de verdade depois
    });
}
