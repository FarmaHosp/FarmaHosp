"use strict";
// ============================================================
// funcionalidades.ts - Recursos comuns a TODAS as páginas internas
//   1) Menu mobile (botão hambúrguer)
//   2) Botão "Sair" do menu do usuário
//
// IMPORTANTE: este arquivo é carregado como script comum (sem type="module"),
// por isso NÃO usa import/export. As constantes ficam dentro das funções
// para não colidir com outros scripts da página.
// ============================================================
// ---------- 1) Menu mobile ----------
// ALTERAÇÃO: antes o código procurava #botao-menu e #menu-principal, que não existiam
// em nenhum HTML, então o menu mobile nunca funcionava. Agora o script:
//   - usa o <nav class="menu"> que já existe e garante o id "menu-principal"
//   - usa o #botao-menu se a página tiver um; se não tiver, CRIA o botão sozinho
//   - injeta o CSS mínimo necessário (mesma ideia do relogio.ts)
function iniciarMenuMobile() {
    const container = document.querySelector('.cabecalho__container');
    const menu = container?.querySelector('.menu') ?? null;
    // Página sem cabeçalho (ex.: tela de login): não há menu para controlar
    if (!container || !menu) {
        return;
    }
    // Garante que o menu tenha um id (usado pelo aria-controls do botão)
    if (!menu.id) {
        menu.id = 'menu-principal';
    }
    // Procura o botão; se a página não tiver, cria um
    let botaoMenu = document.querySelector('#botao-menu');
    if (!botaoMenu) {
        // Estilos só do botão criado aqui (injetados uma única vez)
        const estilo = document.createElement('style');
        estilo.textContent = `
      .botao-menu { display: none; align-items: center; justify-content: center;
        width: 42px; height: 42px; margin-left: auto; padding: 0; border: 1px solid #cfdad7;
        border-radius: 10px; background: #fff; color: #14323a; cursor: pointer; }
      .botao-menu:focus-visible { outline: 2px solid #14323a; outline-offset: 2px; }
      @media (max-width: 860px) {
        .cabecalho__container { position: relative; }
        .botao-menu { display: inline-flex; }
        .cabecalho__container .menu { display: none; position: absolute; top: 100%; left: 0; right: 0;
          z-index: 50; padding: 0.5rem 1rem 1rem; background: #fff; box-shadow: 0 8px 20px rgba(0,0,0,.12); }
        .cabecalho__container .menu.menu--aberto { display: block; }
        .cabecalho__container .menu .menu__lista { flex-direction: column; align-items: stretch; gap: 0.25rem; }
      }
    `;
        document.head.appendChild(estilo);
        botaoMenu = document.createElement('button');
        botaoMenu.id = 'botao-menu';
        botaoMenu.type = 'button';
        botaoMenu.className = 'botao-menu';
        botaoMenu.setAttribute('aria-controls', menu.id);
        botaoMenu.setAttribute('aria-expanded', 'false');
        botaoMenu.setAttribute('aria-label', 'Abrir menu');
        // Ícone de 3 linhas (hambúrguer)
        botaoMenu.innerHTML =
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
        container.appendChild(botaoMenu);
    }
    // Daqui para baixo é a lógica original (abrir/fechar), agora com elementos garantidos
    const botao = botaoMenu;
    const consultaDesktop = window.matchMedia('(min-width: 861px)');
    const definirAberto = (aberto) => {
        botao.setAttribute('aria-expanded', String(aberto));
        botao.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
        menu.classList.toggle('menu--aberto', aberto);
    };
    botao.addEventListener('click', () => {
        definirAberto(botao.getAttribute('aria-expanded') !== 'true');
    });
    // Clicou num link do menu: fecha
    menu.addEventListener('click', (evento) => {
        if (evento.target instanceof Element && evento.target.closest('a')) {
            definirAberto(false);
        }
    });
    // Esc fecha e devolve o foco ao botão
    document.addEventListener('keydown', (evento) => {
        if (evento.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') {
            definirAberto(false);
            botao.focus();
        }
    });
    // Ao voltar para a tela grande, o menu volta ao normal
    consultaDesktop.addEventListener('change', () => {
        definirAberto(false);
    });
}
// ---------- 2) Botão "Sair" ----------
// ALTERAÇÃO: o #btn-sair existe no menu do usuário de todas as páginas, mas só o
// meulogin.ts tratava o logout. Agora qualquer página encerra a sessão ao clicar em "Sair".
function iniciarBotaoSair() {
    const botaoSair = document.getElementById('btn-sair');
    if (!botaoSair) {
        return;
    }
    botaoSair.addEventListener('click', () => {
        // Mesma chave usada pelo login (config.ts: CHAVE_SESSAO)
        const chaveSessao = 'farmahosp_usuario_logado';
        try {
            sessionStorage.removeItem(chaveSessao);
            localStorage.removeItem(chaveSessao);
        }
        catch {
            // Se o navegador bloquear o storage, segue para o login mesmo assim
        }
        window.location.href = './index.html';
    });
}
iniciarMenuMobile();
iniciarBotaoSair();
