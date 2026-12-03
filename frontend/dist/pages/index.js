"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
function elemento(id, tipo) {
    const encontrado = document.getElementById(id);
    if (!(encontrado instanceof tipo)) {
        throw new Error(`Elemento #${id} não encontrado na página.`);
    }
    return encontrado;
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
    form.addEventListener('submit', (evento) => {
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
        botaoEntrar.disabled = true;
        botaoEntrar.classList.add('botao--carregando');
        textoBotao.textContent = 'Entrando...';
        window.setTimeout(() => {
            botaoEntrar.disabled = false;
            botaoEntrar.classList.remove('botao--carregando');
            textoBotao.textContent = 'Entrar';
            areaStatus.textContent = 'Dados válidos. Conecte aqui o seu servidor de autenticação.';
        }, 1200);
    });
}
iniciarLogin();
