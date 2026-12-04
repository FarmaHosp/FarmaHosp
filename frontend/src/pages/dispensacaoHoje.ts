// ============================================================
// dispensacaoHoje.ts - KPI "Dispensações hoje" (FarmaHosp)
// Conta quantas dispensações foram registradas HOJE e mostra
// o número no cartão do Início.
//   - Atualiza sozinho quando uma dispensação é concluída na aba "Dispensação"
//   - Zera às 00:00: cada dia começa uma contagem nova
// ============================================================

// Mesma chave usada pelo dispensacao.ts ao gravar o histórico local
const CHAVE_HISTORICO_DISPENSACOES: string = "farmahosp_historico_dispensacoes";

// Só precisamos da data/hora de cada registro para contar
interface RegistroMinimo {
  registradoEm: string; // ex.: "2026-12-04T16:20:00.000Z"
}

// Compara dois dias no horário LOCAL (ano, mês e dia iguais)
function mesmoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Lê o histórico salvo e conta só os registros feitos hoje
export function contarDispensacoesHoje(): number {
  try {
    const bruto = window.localStorage.getItem(CHAVE_HISTORICO_DISPENSACOES);
    if (!bruto) return 0;

    const lista = JSON.parse(bruto) as RegistroMinimo[];
    if (!Array.isArray(lista)) return 0;

    const hoje = new Date(); // a cada chamada pega o dia ATUAL (por isso vira sozinho à meia-noite)
    return lista.filter((r) => {
      const data = new Date(r.registradoEm);
      // Ignora registros com data inválida
      return !Number.isNaN(data.getTime()) && mesmoDia(data, hoje);
    }).length;
  } catch {
    // JSON quebrado ou localStorage indisponível: considera 0
    return 0;
  }
}

// Escreve o número e o texto de rodapé no cartão do KPI
function atualizarKpi(): void {
  const valor = document.getElementById("kpi-dispensacoes-valor");
  const rodape = document.getElementById("kpi-dispensacoes-rodape");
  if (!valor || !rodape) return;

  const quantidade = contarDispensacoesHoje();

  valor.textContent = quantidade.toLocaleString("pt-BR");
  rodape.textContent =
    quantidade === 0
      ? "Nenhuma dispensação ainda"
      : quantidade === 1
        ? "1 dispensação registrada hoje"
        : `${quantidade} dispensações registradas hoje`;

  // Verde quando já houve dispensação (classe que já existe no CSS)
  rodape.className = "kpi__rodape" + (quantidade > 0 ? " kpi__rodape--positivo" : "");
}

// Agenda uma atualização para a próxima meia-noite (00:00) e repete todo dia
function agendarViradaDoDia(): void {
  const agora = new Date();
  const proximaMeiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, 0, 0, 0, 0);
  // +500 ms de folga para garantir que já é o dia novo
  const espera = proximaMeiaNoite.getTime() - agora.getTime() + 500;

  window.setTimeout(() => {
    atualizarKpi(); // zera o contador do novo dia
    agendarViradaDoDia(); // agenda a próxima virada
  }, espera);
}

// Liga o KPI: mostra o valor agora e mantém atualizado
export function iniciarKpiDispensacoes(): void {
  atualizarKpi();
  agendarViradaDoDia();

  // Outra aba (ex.: Dispensação) gravou o histórico -> atualiza na hora
  window.addEventListener("storage", (evento) => {
    if (evento.key === CHAVE_HISTORICO_DISPENSACOES) atualizarKpi();
  });

  // Voltou para esta aba/página (botão "voltar" ou troca de aba) -> confere de novo
  window.addEventListener("pageshow", atualizarKpi);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) atualizarKpi();
  });

  // Rede de segurança: confere a cada minuto (o navegador pode pausar o temporizador da meia-noite)
  window.setInterval(atualizarKpi, 60000);
}