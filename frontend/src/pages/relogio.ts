// ============================================================
// relogio.ts - Data e hora em tempo real no MEIO do cabeçalho
// (entre a marca "FarmaHosp" e o menu "Início / Catálogo / ...").
//
// Como funciona: o script cria o relógio sozinho e o encaixa dentro
// de ".cabecalho__container", antes da <nav class="menu">. Os estilos
// vêm junto, injetados por aqui, então basta UMA linha em cada página:
//   <script type="module" src="./dist/pages/relogio.js"></script>
// ============================================================

// Estilos do relógio (injetados na página para não depender de outro arquivo .css)
const ESTILOS_RELOGIO: string = `
.relogio {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0 auto;          /* centraliza no espaço entre a marca e o menu */
  padding: 0 1rem;
  line-height: 1.15;
  text-align: center;
  white-space: nowrap;
  font-variant-numeric: tabular-nums; /* números do mesmo tamanho: o relógio não "treme" */
  color: #14323a;
}
.relogio__hora { font-size: 1.2rem; font-weight: 700; letter-spacing: 0.02em; }
.relogio__data { font-size: 0.78rem; color: #5d6f6b; }
/* Telas médias: some a data e fica só a hora */
@media (max-width: 1100px) { .relogio__data { display: none; } }
/* Telas pequenas: o cabeçalho já está cheio, então o relógio é escondido */
@media (max-width: 640px) { .relogio { display: none; } }
`;

// Primeira letra maiúscula: "sexta-feira" -> "Sexta-feira"
function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Cria o relógio, coloca no cabeçalho e o mantém atualizado a cada segundo
function iniciarRelogio(): void {
  const container = document.querySelector<HTMLElement>(".cabecalho__container");
  const menu = container?.querySelector<HTMLElement>(".menu");
  // Página sem cabeçalho (ex.: tela de login) ou relógio já criado: não faz nada
  if (!container || !menu || document.getElementById("relogio-cabecalho")) return;

  // Injeta os estilos uma única vez
  const estilo = document.createElement("style");
  estilo.textContent = ESTILOS_RELOGIO;
  document.head.appendChild(estilo);

  // Monta o elemento: <time> com a hora (grande) e a data (pequena)
  const relogio = document.createElement("time");
  relogio.id = "relogio-cabecalho";
  relogio.className = "relogio";

  const hora = document.createElement("span");
  hora.className = "relogio__hora";
  const data = document.createElement("span");
  data.className = "relogio__data";
  relogio.append(hora, data);

  // Encaixa ENTRE a marca e o menu
  container.insertBefore(relogio, menu);

  // Atualiza os textos com a data/hora atuais do computador do usuário
  const atualizar = (): void => {
    const agora = new Date();
    hora.textContent = agora.toLocaleTimeString("pt-BR", { hour12: false });
    data.textContent = `${capitalizar(agora.toLocaleDateString("pt-BR", { weekday: "long" }))}, ${agora.toLocaleDateString("pt-BR")}`;
    relogio.dateTime = agora.toISOString(); // valor "de máquina" do <time>
  };

  // Chama no próximo "virar de segundo" e repete: assim os segundos acompanham o relógio real
  const agendar = (): void => {
    atualizar();
    window.setTimeout(agendar, 1000 - (Date.now() % 1000));
  };
  agendar();
}

iniciarRelogio();

// Torna este arquivo um módulo (cada página tem seu próprio escopo)
export {};