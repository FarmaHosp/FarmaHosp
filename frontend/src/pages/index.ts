// ============================================================
// index.ts - Tela de login (FarmaHosp)
//
// Funcionamento:
//   1) Valida a matrícula e a senha.
//   2) Envia as credenciais para a API.
//   3) O servidor verifica se o funcionário existe.
//   4) O servidor verifica a senha.
//   5) Recebe os dados do funcionário autenticado.
//   6) Armazena a sessão.
//   7) Redireciona para a página inicial.
//
// Autenticação:
//   - Matrícula: FARM001, FARM002, FARM003...
//   - Senha: definida no cadastro do funcionário.
// ============================================================

import {
  API_LOGIN,
  CHAVE_SESSAO,
  ROTA_INICIO,
  acordarServidor
} from "./config.js";

// ============================================================
// CONFIGURAÇÕES
// ============================================================

// Tempo máximo de espera pela API
const TEMPO_LIMITE_MS = 40000;

// Tempo para exibir aviso de conexão lenta
const AVISO_LENTO_MS = 4000;

// ============================================================
// INTERFACE DO FUNCIONÁRIO
// ============================================================

interface UsuarioLogado {
  id: number;
  nome: string;
  matricula: string;
}

// ============================================================
// LOCALIZAÇÃO DOS ELEMENTOS HTML
// ============================================================

function elemento<T extends HTMLElement>(
  id: string,
  tipo: new () => T
): T {

  const encontrado = document.getElementById(id);

  if (!(encontrado instanceof tipo)) {
    throw new Error(`Elemento #${id} não encontrado na página.`);
  }

  return encontrado;
}

// ============================================================
// MONTAGEM DOS DADOS ENVIADOS PARA A API
// ============================================================

function montarCorpoLogin(
  matricula: string,
  senha: string
): Record<string, string> {

  return {
    matricula,
    senha
  };
}

// ============================================================
// EXTRAÇÃO DOS DADOS DO FUNCIONÁRIO
// ============================================================

// Aceita respostas nos formatos:
// { funcionario: { funcionario_id, nome, matricula } }
//
// ou:
//
// { id, nome, matricula }

function extrairUsuario(dados: unknown): UsuarioLogado | null {

  if (typeof dados !== "object" || dados === null) {
    return null;
  }

  const bruto = dados as Record<string, unknown>;

  const f = (
    typeof bruto.funcionario === "object" &&
    bruto.funcionario !== null
  )
    ? bruto.funcionario as Record<string, unknown>
    : bruto;

  const id = Number(f.funcionario_id ?? f.id);

  const nome = String(f.nome ?? "").trim();

  const matricula = String(f.matricula ?? "")
    .trim()
    .toUpperCase();

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !nome ||
    !matricula
  ) {
    return null;
  }

  return {
    id,
    nome,
    matricula
  };
}

// ============================================================
// INICIALIZAÇÃO DO LOGIN
// ============================================================

function iniciarLogin(): void {

  // ----------------------------------------------------------
  // ELEMENTOS DO FORMULÁRIO
  // ----------------------------------------------------------

  const form = elemento(
    "form-login",
    HTMLFormElement
  );

  form.noValidate = true;

  const campoMatricula = elemento(
    "matricula",
    HTMLInputElement
  );

  const campoSenha = elemento(
    "senha",
    HTMLInputElement
  );

  const erroMatricula = elemento(
    "erro-matricula",
    HTMLParagraphElement
  );

  const erroSenha = elemento(
    "erro-senha",
    HTMLParagraphElement
  );

  const botaoOlho = elemento(
    "alternar-senha",
    HTMLButtonElement
  );

  const botaoEntrar = elemento(
    "btn-entrar",
    HTMLButtonElement
  );

  const areaStatus = elemento(
    "status",
    HTMLParagraphElement
  );

  const textoBotaoEncontrado = botaoEntrar.querySelector<HTMLSpanElement>(
  ".botao__texto"
);

if (!textoBotaoEncontrado) {
  throw new Error("Texto do botão de entrada não encontrado.");
}

const textoBotao: HTMLSpanElement = textoBotaoEncontrado;

  // ----------------------------------------------------------
  // CONFIGURAÇÕES DE VALIDAÇÃO
  // ----------------------------------------------------------

  const TAMANHO_MINIMO_SENHA = 6;

  const padraoMatricula = /^FARM\d{3}$/;

  // ----------------------------------------------------------
  // ACORDA O SERVIDOR
  // ----------------------------------------------------------

  acordarServidor();

  // ==========================================================
  // FUNÇÕES AUXILIARES
  // ==========================================================

  // Exibe ou remove erros dos campos
  function marcarErro(
    campo: HTMLInputElement,
    areaErro: HTMLParagraphElement,
    mensagem: string
  ): void {

    areaErro.textContent = mensagem;

    if (mensagem !== "") {

      campo.setAttribute("aria-invalid", "true");

      campo.setAttribute(
        "aria-describedby",
        areaErro.id
      );

    } else {

      campo.removeAttribute("aria-invalid");

      campo.removeAttribute("aria-describedby");

    }
  }

  // Limpa mensagens gerais
  function limparStatus(): void {
    areaStatus.textContent = "";
  }

  // ==========================================================
  // VALIDAÇÃO DA MATRÍCULA
  // ==========================================================

  function validarMatricula(): boolean {

    const valor = campoMatricula.value
      .trim()
      .toUpperCase();

    campoMatricula.value = valor;

    if (valor === "") {

      marcarErro(
        campoMatricula,
        erroMatricula,
        "Informe sua matrícula."
      );

      return false;
    }

    if (!padraoMatricula.test(valor)) {

      marcarErro(
        campoMatricula,
        erroMatricula,
        "Informe uma matrícula válida, como FARM001."
      );

      return false;
    }

    marcarErro(
      campoMatricula,
      erroMatricula,
      ""
    );

    return true;
  }

  // ==========================================================
  // VALIDAÇÃO DA SENHA
  // ==========================================================

  function validarSenha(): boolean {

    const valor = campoSenha.value;

    if (valor === "") {

      marcarErro(
        campoSenha,
        erroSenha,
        "Informe sua senha."
      );

      return false;
    }

    if (valor.length < TAMANHO_MINIMO_SENHA) {

      marcarErro(
        campoSenha,
        erroSenha,
        `A senha deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`
      );

      return false;
    }

    marcarErro(
      campoSenha,
      erroSenha,
      ""
    );

    return true;
  }

  // ==========================================================
  // ESTADO DO BOTÃO DE LOGIN
  // ==========================================================

  function definirCarregando(carregando: boolean): void {

    botaoEntrar.disabled = carregando;

    botaoEntrar.classList.toggle(
      "botao--carregando",
      carregando
    );

    textoBotao.textContent = carregando
      ? "Entrando..."
      : "Entrar";
  }

  // ==========================================================
  // MOSTRAR / OCULTAR SENHA
  // ==========================================================

  botaoOlho.addEventListener("click", () => {

    const visivel = campoSenha.type === "text";

    campoSenha.type = visivel
      ? "password"
      : "text";

    botaoOlho.setAttribute(
      "aria-pressed",
      String(!visivel)
    );

    botaoOlho.setAttribute(
      "aria-label",
      visivel
        ? "Mostrar senha"
        : "Ocultar senha"
    );

    campoSenha.focus();

  });

  // ==========================================================
  // VALIDAÇÃO EM TEMPO REAL
  // ==========================================================

  campoMatricula.addEventListener("blur", () => {

    if (campoMatricula.value !== "") {
      validarMatricula();
    }

  });

  campoMatricula.addEventListener("input", () => {

    campoMatricula.value = campoMatricula.value
      .toUpperCase();

    limparStatus();

    if (campoMatricula.hasAttribute("aria-invalid")) {
      validarMatricula();
    }

  });

  campoSenha.addEventListener("input", () => {

    limparStatus();

    if (campoSenha.hasAttribute("aria-invalid")) {
      validarSenha();
    }

  });

  // ==========================================================
  // ENVIO DO FORMULÁRIO
  // ==========================================================

  form.addEventListener(
    "submit",
    async (evento: SubmitEvent) => {

      evento.preventDefault();

      limparStatus();

      // ------------------------------------------------------
      // VALIDA OS CAMPOS
      // ------------------------------------------------------

      const matriculaOk = validarMatricula();

      const senhaOk = validarSenha();

      if (!matriculaOk) {

        campoMatricula.focus();

        return;
      }

      if (!senhaOk) {

        campoSenha.focus();

        return;
      }

      // ------------------------------------------------------
      // INICIA CARREGAMENTO
      // ------------------------------------------------------

      definirCarregando(true);

      let redirecionando = false;

      const avisoLento = window.setTimeout(() => {

        areaStatus.textContent =
          "Conectando ao servidor, isso pode levar alguns segundos...";

      }, AVISO_LENTO_MS);

      const controle = new AbortController();

      const cancelamento = window.setTimeout(() => {

        controle.abort();

      }, TEMPO_LIMITE_MS);

      // ======================================================
      // REQUISIÇÃO PARA A API
      // ======================================================

      try {

        const resposta = await fetch(API_LOGIN, {

          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify(
            montarCorpoLogin(
              campoMatricula.value.trim().toUpperCase(),
              campoSenha.value
            )
          ),

          signal: controle.signal

        });

        // ----------------------------------------------------
        // CREDENCIAIS INCORRETAS
        // ----------------------------------------------------

        if (
          resposta.status === 400 ||
          resposta.status === 401 ||
          resposta.status === 404
        ) {

          areaStatus.textContent =
            "Matrícula ou senha incorretas.";

          campoSenha.value = "";

          campoSenha.focus();

          return;
        }

        // ----------------------------------------------------
        // OUTROS ERROS DO SERVIDOR
        // ----------------------------------------------------

        if (!resposta.ok) {

          throw new Error(
            `Falha no login. Status: ${resposta.status}`
          );

        }

        // ----------------------------------------------------
        // PROCESSA RESPOSTA
        // ----------------------------------------------------

        const dados: unknown = await resposta.json();

        const usuario = extrairUsuario(dados);

        if (!usuario) {

          throw new Error(
            "Resposta de autenticação em formato inesperado."
          );

        }

        // ----------------------------------------------------
        // SALVA A SESSÃO
        // ----------------------------------------------------

        sessionStorage.setItem(
          CHAVE_SESSAO,
          JSON.stringify({
            funcionario: usuario
          })
        );

        // ----------------------------------------------------
        // REDIRECIONAMENTO
        // ----------------------------------------------------

        redirecionando = true;

        areaStatus.textContent = "Login realizado com sucesso!";

        window.location.href = ROTA_INICIO;

      } catch (erro) {

        console.error("Erro na autenticação:", erro);

        if (
          erro instanceof DOMException &&
          erro.name === "AbortError"
        ) {

          areaStatus.textContent =
            "O servidor demorou para responder. Tente novamente.";

        } else {

          areaStatus.textContent =
            "Não foi possível realizar o login. Verifique sua conexão e tente novamente.";

        }

      } finally {

        // ----------------------------------------------------
        // LIMPA TEMPORIZADORES
        // ----------------------------------------------------

        window.clearTimeout(avisoLento);

        window.clearTimeout(cancelamento);

        // ----------------------------------------------------
        // LIBERA O BOTÃO
        // ----------------------------------------------------

        if (!redirecionando) {

          definirCarregando(false);

        }

      }

    }
  );

}

// ============================================================
// INICIALIZA A PÁGINA
// ============================================================

iniciarLogin();