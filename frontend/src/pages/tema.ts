// ============================================================
// tema.ts — alterna entre o modo CLARO e o modo ESCURO
// ------------------------------------------------------------
// Como funciona:
//  - O tema escolhido é guardado no localStorage (chave "farmahosp-tema").
//  - O tema é aplicado colocando  data-tema="escuro"  na tag <html>.
//    (no modo claro o atributo simplesmente não existe)
//  - O css/tema-escuro.css só pinta de escuro quando esse atributo existe.
//  - Qualquer botão com o atributo  data-alternar-tema  vira um botão de tema.
//
// IMPORTANTE: a PRIMEIRA aplicação do tema (antes da página aparecer) é feita
// por um pequeno <script> dentro do <head> de cada HTML. Isso evita o "flash"
// branco ao trocar de página. Este arquivo cuida do clique no botão.
// ============================================================

// "export {}" transforma este arquivo em módulo, evitando conflito de nomes
// com outros arquivos .ts do projeto (strict + Node16)
export {};

// Nome da chave usada no localStorage (precisa ser igual à do <script> do <head>)
const CHAVE_TEMA = 'farmahosp-tema';

// Os dois temas possíveis
type Tema = 'claro' | 'escuro';

// Lê o tema que está aplicado agora na página
function obterTemaAtual(): Tema {
  return document.documentElement.getAttribute('data-tema') === 'escuro' ? 'escuro' : 'claro';
}

// Aplica um tema na página (liga ou desliga o atributo data-tema)
function aplicarTema(tema: Tema): void {
  if (tema === 'escuro') {
    document.documentElement.setAttribute('data-tema', 'escuro');
  } else {
    document.documentElement.removeAttribute('data-tema');
  }
  atualizarBotoes(tema);
}

// Guarda a escolha do usuário (try/catch: o localStorage pode estar bloqueado)
function salvarTema(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // sem localStorage o tema só vale até recarregar a página
  }
}

// Atualiza ícone, texto e acessibilidade de TODOS os botões de tema da página
function atualizarBotoes(tema: Tema): void {
  const escuro = tema === 'escuro';

  document.querySelectorAll<HTMLButtonElement>('[data-alternar-tema]').forEach((botao) => {
    // aria-pressed informa a leitores de tela se o modo escuro está ligado
    botao.setAttribute('aria-pressed', String(escuro));
    botao.setAttribute('aria-label', escuro ? 'Ativar modo claro' : 'Ativar modo escuro');

    // Dentro do botão: ☀ quando está escuro (clicar volta ao claro) e ☾ quando está claro
    const icone = botao.querySelector<HTMLElement>('[data-tema-icone]');
    const texto = botao.querySelector<HTMLElement>('[data-tema-texto]');
    if (icone) icone.textContent = escuro ? '☀' : '☾';
    if (texto) texto.textContent = escuro ? 'Modo claro' : 'Modo escuro';
  });
}

// Liga os cliques e deixa os botões com o texto certo
function iniciarTema(): void {
  atualizarBotoes(obterTemaAtual());

  document.querySelectorAll<HTMLButtonElement>('[data-alternar-tema]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const novoTema: Tema = obterTemaAtual() === 'escuro' ? 'claro' : 'escuro';
      aplicarTema(novoTema);
      salvarTema(novoTema);
    });
  });

  // Se o usuário trocar o tema em OUTRA aba do FarmaHosp, esta aba acompanha
  window.addEventListener('storage', (evento: StorageEvent) => {
    if (evento.key === CHAVE_TEMA && (evento.newValue === 'claro' || evento.newValue === 'escuro')) {
      aplicarTema(evento.newValue);
    }
  });
}

// Espera o HTML carregar para encontrar os botões
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarTema);
} else {
  iniciarTema();
}