// ALTERAÇÃO: a chave da sessão e a rota de saída vêm do config central
// (antes eram constantes soltas aqui, duplicadas em outros arquivos)
import { CHAVE_SESSAO, ROTA_LOGIN } from "./config.js";

// Dados que o back-end devolve no login (POST /funcionarios/login -> funcionario)
interface DadosUsuario {
  id: number;
  nome: string;
  matricula: string;
}

function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "FH";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

// Lê o usuário da sessão (gravado pelo login). Aceita { funcionario: { id, nome, matricula } } ou { id | funcionario_id, nome, matricula }.
// Sem sessão válida, devolve null.
function carregarUsuario(): DadosUsuario | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SESSAO) ?? localStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return null;

    const lido = JSON.parse(bruto) as Record<string, unknown>;
    const dados = (typeof lido.funcionario === "object" && lido.funcionario !== null ? lido.funcionario : lido) as Record<string, unknown>;
    const id = Number(dados.funcionario_id ?? dados.id);
    const nome = String(dados.nome ?? "").trim();
    const matricula = String(dados.matricula ?? "").trim();
    if (!Number.isInteger(id) || id <= 0 || !nome || !matricula) return null;
    return { id, nome, matricula };
  } catch {
    return null;
  }
}

function encerrarSessao(evento?: Event): void {
  evento?.preventDefault();
  try {
    localStorage.removeItem(CHAVE_SESSAO);
    sessionStorage.removeItem(CHAVE_SESSAO);
  } catch {
    // Ignora falhas de limpeza
  }
  window.location.href = ROTA_LOGIN;
}

// Esconde o campo (e, se for uma linha só dele, o rótulo junto)
function esconderCampo(elemento: HTMLElement | null): void {
  if (!elemento) return;
  const pai = elemento.parentElement;
  const paiTemOutrosDados = pai?.querySelector("#usuario-nome, #usuario-matricula, #usuario-iniciais");
  (pai && !paiTemOutrosDados ? pai : elemento).hidden = true;
}

function iniciarMeuLogin(): void {
  const usuario = carregarUsuario();

  // Sem login válido não há o que mostrar: volta para a tela de login
  if (!usuario) {
    window.location.href = ROTA_LOGIN;
    return;
  }

  const elIniciais = document.getElementById("usuario-iniciais");
  const elNome = document.getElementById("usuario-nome");
  const elMatricula = document.getElementById("usuario-matricula");

  if (elIniciais) elIniciais.textContent = obterIniciais(usuario.nome);
  if (elNome) elNome.textContent = usuario.nome;
  if (elMatricula) elMatricula.textContent = usuario.matricula;

  // O back-end não guarda e-mail e não tem rota para trocar a senha: esses campos saem da tela
  esconderCampo(document.getElementById("usuario-email"));
  esconderCampo(document.getElementById("usuario-senha-mascara"));
  esconderCampo(document.getElementById("btn-alternar-senha"));
  esconderCampo(document.getElementById("btn-abrir-mudar-senha"));
  const secaoMudarSenha = document.getElementById("secao-mudar-senha");
  if (secaoMudarSenha) secaoMudarSenha.hidden = true;

  // "Sair": encerra a sessão
  document.querySelectorAll<HTMLElement>("[data-acao-sair]").forEach((elemento) => {
    elemento.addEventListener("click", encerrarSessao);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarMeuLogin, { once: true });
} else {
  iniciarMeuLogin();
}

export {};