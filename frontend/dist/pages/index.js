// ============================================================
// index.ts - Tela de login (FarmaHosp)
// ALTERAÇÃO: o login agora é REAL. Antes ele só validava o formato dos campos
// e mostrava "Conecte aqui o seu servidor". Agora:
//   1) valida os campos
//   2) envia POST /funcionarios/login ao back-end
//   3) grava a sessão (a mesma que o meulogin.ts lê)
//   4) redireciona para o Início
// ============================================================
// ALTERAÇÃO: config central (URL da API, chave da sessão e rotas)
import { API_LOGIN, CHAVE_SESSAO, ROTA_INICIO, acordarServidor } from "./config.js";
// Tempo máximo de espera pelo servidor (o Render pode demorar a "acordar")
const TEMPO_LIMITE_MS = 40000;
// Depois desse tempo avisamos o usuário que o servidor está acordando
const AVISO_LENTO_MS = 4000;
function elemento(id, tipo) {
    const encontrado = document.getElementById(id);
    if (!(encontrado instanceof tipo)) {
        throw new Error(`Elemento #${id} não encontrado na página.`);
    }
    return encontrado;
}
// ALTERAÇÃO: monta o corpo enviado ao back-end.
// ATENÇÃO: confira no back-end (rota/repository de funcionarios) quais campos
// o login espera. Se for matrícula em vez de e-mail, troque APENAS esta função.
function montarCorpoLogin(email, senha) {
    return { email, senha };
}
// ALTERAÇÃO: aceita { funcionario: {...} } ou o objeto direto, e valida os campos.
// Se faltar algo, devolve null (o login é tratado como falha).
function extrairUsuario(dados) {
    if (typeof dados !== "object" || dados === null)
        return null;
    const bruto = dados;
    const f = (typeof bruto.funcionario === "object" && bruto.funcionario !== null ? bruto.funcionario : bruto);
    const id = Number(f.funcionario_id ?? f.id);
    const nome = String(f.nome ?? "").trim();
    const matricula = String(f.matricula ?? "").trim();
    if (!Number.isInteger(id) || id <= 0 || !nome || !matricula)
        return null;
    return { id, nome, matricula };
}
function iniciarLogin() {
    const form = elemento('form-login', HTMLFormElement);
    form.noValidate = true;
    const campoEmail = elemento('email', HTMLInputElement);
    const campoSenha = elemento('senha', HTMLInputElement);
    const erroEmail = elemento('erro-email', HTMLParagraphElement);
    const erroSenha = elemento('erro-senha', HTMLParagraphElement);
    const botaoOlho = elemento('alternar-senha', HTMLButtonElement);
    const botaoEntrar = elemento('btn-entrar', HTMLButtonElement);
    const areaStatus = elemento('status', HTMLParagraphElement);
    const textoBotao = botaoEntrar.querySelector('.botao__texto');
    if (!textoBotao) {
        throw new Error('Texto do botão de entrada não encontrado.');
    }
    const padraoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const TAMANHO_MINIMO_SENHA = 8;
    // ALTERAÇÃO: já acorda o servidor enquanto o usuário digita
    acordarServidor();
    function marcarErro(campo, areaErro, mensagem) {
        areaErro.textContent = mensagem;
        if (mensagem !== '') {
            campo.setAttribute('aria-invalid', 'true');
            campo.setAttribute('aria-describedby', areaErro.id);
        }
        else {
            campo.removeAttribute('aria-invalid');
            campo.removeAttribute('aria-describedby');
        }
    }
    function validarEmail() {
        const valor = campoEmail.value.trim();
        if (valor === '') {
            marcarErro(campoEmail, erroEmail, 'Informe o seu e-mail.');
            return false;
        }
        if (!padraoEmail.test(valor)) {
            marcarErro(campoEmail, erroEmail, 'Digite um e-mail válido, como nome@hospital.com.br.');
            return false;
        }
        marcarErro(campoEmail, erroEmail, '');
        return true;
    }
    function validarSenha() {
        const valor = campoSenha.value;
        if (valor === '') {
            marcarErro(campoSenha, erroSenha, 'Informe a sua senha.');
            return false;
        }
        if (valor.length < TAMANHO_MINIMO_SENHA) {
            marcarErro(campoSenha, erroSenha, `A senha deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`);
            return false;
        }
        marcarErro(campoSenha, erroSenha, '');
        return true;
    }
    // Liga/desliga o estado de "carregando" do botão Entrar
    function definirCarregando(carregando) {
        botaoEntrar.disabled = carregando;
        botaoEntrar.classList.toggle('botao--carregando', carregando);
        textoBotao.textContent = carregando ? 'Entrando...' : 'Entrar';
    }
    botaoOlho.addEventListener('click', () => {
        const visivel = campoSenha.type === 'text';
        campoSenha.type = visivel ? 'password' : 'text';
        botaoOlho.setAttribute('aria-pressed', String(!visivel));
        botaoOlho.setAttribute('aria-label', visivel ? 'Mostrar senha' : 'Ocultar senha');
        campoSenha.focus();
    });
    campoEmail.addEventListener('blur', () => {
        if (campoEmail.value !== '') {
            validarEmail();
        }
    });
    campoEmail.addEventListener('input', () => {
        if (campoEmail.hasAttribute('aria-invalid')) {
            validarEmail();
        }
    });
    campoSenha.addEventListener('input', () => {
        if (campoSenha.hasAttribute('aria-invalid')) {
            validarSenha();
        }
    });
    // ALTERAÇÃO: o envio agora é assíncrono (espera a resposta do back-end)
    form.addEventListener('submit', async (evento) => {
        evento.preventDefault();
        areaStatus.textContent = '';
        const emailOk = validarEmail();
        const senhaOk = validarSenha();
        if (!emailOk) {
            campoEmail.focus();
            return;
        }
        if (!senhaOk) {
            campoSenha.focus();
            return;
        }
        definirCarregando(true);
        // Se o servidor demorar (Render acordando), avisamos o usuário
        const avisoLento = window.setTimeout(() => {
            areaStatus.textContent = 'Conectando ao servidor, isso pode levar alguns segundos...';
        }, AVISO_LENTO_MS);
        // Cancela a requisição se passar do tempo limite
        const controle = new AbortController();
        const cancelamento = window.setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
        let redirecionando = false;
        try {
            const resposta = await fetch(API_LOGIN, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(montarCorpoLogin(campoEmail.value.trim(), campoSenha.value)),
                signal: controle.signal,
            });
            // Credenciais recusadas pelo back-end
            if (resposta.status === 400 || resposta.status === 401 || resposta.status === 404) {
                areaStatus.textContent = 'E-mail ou senha incorretos.';
                campoSenha.focus();
                return;
            }
            if (!resposta.ok) {
                throw new Error(`Falha no login (status ${resposta.status}).`);
            }
            const usuario = extrairUsuario(await resposta.json());
            if (!usuario) {
                throw new Error('Resposta de login em formato inesperado.');
            }
            // Grava a sessão no MESMO formato que o meulogin.ts lê
            sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ funcionario: usuario }));
            redirecionando = true;
            window.location.href = ROTA_INICIO;
        }
        catch (erro) {
            console.error(erro);
            areaStatus.textContent =
                erro instanceof DOMException && erro.name === 'AbortError'
                    ? 'O servidor demorou para responder. Tente novamente.'
                    : 'Não foi possível entrar agora. Tente novamente em instantes.';
        }
        finally {
            window.clearTimeout(avisoLento);
            window.clearTimeout(cancelamento);
            // Se vamos redirecionar, mantém o botão travado; senão, libera para nova tentativa
            if (!redirecionando)
                definirCarregando(false);
        }
    });
}
iniciarLogin();
