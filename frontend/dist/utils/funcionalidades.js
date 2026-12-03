"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
function iniciarMenuMobile() {
    const botaoMenu = document.querySelector('#botao-menu');
    const menu = document.querySelector('#menu-principal');
    if (!botaoMenu || !menu) {
        return;
    }
    const consultaDesktop = window.matchMedia('(min-width: 861px)');
    const definirAberto = (aberto) => {
        botaoMenu.setAttribute('aria-expanded', String(aberto));
        botaoMenu.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
        menu.classList.toggle('menu--aberto', aberto);
    };
    botaoMenu.addEventListener('click', () => {
        definirAberto(botaoMenu.getAttribute('aria-expanded') !== 'true');
    });
    menu.addEventListener('click', (evento) => {
        if (evento.target instanceof Element && evento.target.closest('a')) {
            definirAberto(false);
        }
    });
    document.addEventListener('keydown', (evento) => {
        if (evento.key === 'Escape' && botaoMenu.getAttribute('aria-expanded') === 'true') {
            definirAberto(false);
            botaoMenu.focus();
        }
    });
    consultaDesktop.addEventListener('change', () => {
        definirAberto(false);
    });
}
iniciarMenuMobile();
