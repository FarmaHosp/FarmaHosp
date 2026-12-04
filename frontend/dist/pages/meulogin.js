const CHAVE_SESSAO = "farmahosp_usuario_logado";
const CHAVE_CONTAS = "farmahosp_contas";
const ROTA_SAIDA = "./index.html";
const USUARIO_PADRAO = {
    nome: "Carlos Eduardo Mendes",
    matricula: "FARM002",
    email: "carlos.mendes@farmahosp.com.br",
    senha: "SenhaInicial123"
};
function obterIniciais(nome) {
    const partes = nome.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0)
        return "FH";
    if (partes.length === 1)
        return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}
function carregarUsuario() {
    try {
        const bruto = sessionStorage.getItem(CHAVE_SESSAO) ?? localStorage.getItem(CHAVE_SESSAO);
        if (bruto) {
            const dados = JSON.parse(bruto);
            return {
                nome: dados.nome?.trim() || USUARIO_PADRAO.nome,
                matricula: dados.matricula?.trim() || USUARIO_PADRAO.matricula,
                email: dados.email?.trim() || USUARIO_PADRAO.email,
                senha: dados.senha || USUARIO_PADRAO.senha
            };
        }
    }
    catch {
        // Usa o perfil padrão se houver erro de leitura
    }
    return { ...USUARIO_PADRAO };
}
function persistirUsuario(usuario) {
    const json = JSON.stringify(usuario);
    try {
        localStorage.setItem(CHAVE_SESSAO, json);
        sessionStorage.setItem(CHAVE_SESSAO, json);
        const contasBrutas = localStorage.getItem(CHAVE_CONTAS);
        if (contasBrutas) {
            const contas = JSON.parse(contasBrutas);
            if (Array.isArray(contas)) {
                const atualizadas = contas.map((conta) => conta.email.toLowerCase() === usuario.email.toLowerCase() || conta.matricula === usuario.matricula
                    ? { ...conta, senha: usuario.senha }
                    : conta);
                localStorage.setItem(CHAVE_CONTAS, JSON.stringify(atualizadas));
            }
        }
    }
    catch {
        // Ignora restrições de armazenamento do navegador
    }
}
function encerrarSessao(evento) {
    evento?.preventDefault();
    try {
        localStorage.removeItem(CHAVE_SESSAO);
        sessionStorage.removeItem(CHAVE_SESSAO);
    }
    catch {
        // Ignora falhas de limpeza
    }
    window.location.href = ROTA_SAIDA;
}
function iniciarMeuLogin() {
    let usuario = carregarUsuario();
    let senhaVisivel = false;
    const elIniciais = document.getElementById("usuario-iniciais");
    const elNome = document.getElementById("usuario-nome");
    const elMatricula = document.getElementById("usuario-matricula");
    const elEmail = document.getElementById("usuario-email");
    const elSenhaMascara = document.getElementById("usuario-senha-mascara");
    const btnAlternarSenha = document.getElementById("btn-alternar-senha");
    const secaoMudarSenha = document.getElementById("secao-mudar-senha");
    const btnAbrirMudarSenha = document.getElementById("btn-abrir-mudar-senha");
    const btnFecharMudarSenha = document.getElementById("btn-fechar-mudar-senha");
    const form = document.getElementById("form-mudar-senha");
    const inputAtual = document.getElementById("senha-atual");
    const inputNova = document.getElementById("nova-senha");
    const inputConfirmar = document.getElementById("confirmar-senha");
    const btnLimpar = document.getElementById("btn-limpar-senha");
    const erroAtual = document.getElementById("erro-senha-atual");
    const erroNova = document.getElementById("erro-nova-senha");
    const erroConfirmar = document.getElementById("erro-confirmar-senha");
    const feedback = document.getElementById("meulogin-feedback");
    const atualizarMascaraSenha = () => {
        if (!elSenhaMascara || !btnAlternarSenha)
            return;
        if (senhaVisivel) {
            elSenhaMascara.textContent = usuario.senha;
            btnAlternarSenha.textContent = "Ocultar senha";
            btnAlternarSenha.setAttribute("aria-pressed", "true");
        }
        else {
            elSenhaMascara.textContent = "•".repeat(Math.max(8, usuario.senha.length));
            btnAlternarSenha.textContent = "Mostrar senha";
            btnAlternarSenha.setAttribute("aria-pressed", "false");
        }
    };
    const renderizarPerfil = () => {
        if (elIniciais)
            elIniciais.textContent = obterIniciais(usuario.nome);
        if (elNome)
            elNome.textContent = usuario.nome;
        if (elMatricula)
            elMatricula.textContent = usuario.matricula;
        if (elEmail)
            elEmail.textContent = usuario.email;
        atualizarMascaraSenha();
    };
    const limparErros = () => {
        [inputAtual, inputNova, inputConfirmar].forEach((campo) => {
            campo?.removeAttribute("aria-invalid");
        });
        if (erroAtual)
            erroAtual.textContent = "";
        if (erroNova)
            erroNova.textContent = "";
        if (erroConfirmar)
            erroConfirmar.textContent = "";
        if (feedback) {
            feedback.textContent = "";
            feedback.className = "meulogin-feedback";
        }
    };
    const mostrarFeedback = (tipo, mensagem) => {
        if (!feedback)
            return;
        feedback.textContent = mensagem;
        feedback.className = `meulogin-feedback meulogin-feedback--${tipo}`;
    };
    const definirVisibilidadeMudarSenha = (visivel, focarCampo = false) => {
        if (!secaoMudarSenha)
            return;
        secaoMudarSenha.hidden = !visivel;
        btnAbrirMudarSenha?.setAttribute("aria-expanded", String(visivel));
        if (visivel && focarCampo) {
            inputAtual?.focus();
        }
        else if (!visivel) {
            form?.reset();
            limparErros();
        }
    };
    renderizarPerfil();
    btnAlternarSenha?.addEventListener("click", () => {
        senhaVisivel = !senhaVisivel;
        atualizarMascaraSenha();
    });
    btnAbrirMudarSenha?.addEventListener("click", () => {
        const deveAbrir = Boolean(secaoMudarSenha?.hidden ?? true);
        definirVisibilidadeMudarSenha(deveAbrir, deveAbrir);
    });
    btnFecharMudarSenha?.addEventListener("click", () => {
        definirVisibilidadeMudarSenha(false);
        btnAbrirMudarSenha?.focus();
    });
    btnLimpar?.addEventListener("click", () => {
        form?.reset();
        limparErros();
    });
    document.querySelectorAll("[data-acao-sair]").forEach((elemento) => {
        elemento.addEventListener("click", encerrarSessao);
    });
    form?.addEventListener("submit", (event) => {
        event.preventDefault();
        limparErros();
        const senhaAtual = inputAtual?.value ?? "";
        const novaSenha = inputNova?.value ?? "";
        const confirmarSenha = inputConfirmar?.value ?? "";
        let valido = true;
        if (!senhaAtual.trim()) {
            inputAtual?.setAttribute("aria-invalid", "true");
            if (erroAtual)
                erroAtual.textContent = "Informe sua senha atual.";
            valido = false;
        }
        else if (senhaAtual !== usuario.senha) {
            inputAtual?.setAttribute("aria-invalid", "true");
            if (erroAtual)
                erroAtual.textContent = "A senha atual não confere.";
            valido = false;
        }
        const possuiLetra = /[A-Za-zÀ-ÿ]/.test(novaSenha);
        const possuiNumero = /\d/.test(novaSenha);
        if (novaSenha.length < 8) {
            inputNova?.setAttribute("aria-invalid", "true");
            if (erroNova)
                erroNova.textContent = "A nova senha deve ter pelo menos 8 caracteres.";
            valido = false;
        }
        else if (!possuiLetra || !possuiNumero) {
            inputNova?.setAttribute("aria-invalid", "true");
            if (erroNova)
                erroNova.textContent = "Use pelo menos uma letra e um número.";
            valido = false;
        }
        else if (novaSenha === senhaAtual) {
            inputNova?.setAttribute("aria-invalid", "true");
            if (erroNova)
                erroNova.textContent = "A nova senha deve ser diferente da atual.";
            valido = false;
        }
        if (!confirmarSenha) {
            inputConfirmar?.setAttribute("aria-invalid", "true");
            if (erroConfirmar)
                erroConfirmar.textContent = "Confirme a nova senha.";
            valido = false;
        }
        else if (confirmarSenha !== novaSenha) {
            inputConfirmar?.setAttribute("aria-invalid", "true");
            if (erroConfirmar)
                erroConfirmar.textContent = "As senhas não coincidem.";
            valido = false;
        }
        if (!valido) {
            mostrarFeedback("erro", "Revise os campos indicados antes de salvar.");
            return;
        }
        usuario = { ...usuario, senha: novaSenha };
        persistirUsuario(usuario);
        atualizarMascaraSenha();
        form.reset();
        mostrarFeedback("sucesso", "Senha alterada com sucesso.");
    });
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarMeuLogin, { once: true });
}
else {
    iniciarMeuLogin();
}
export {};
