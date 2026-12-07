// ============================================================
// dispensacaoHoje.ts - KPI "Dispensações hoje" (FarmaHosp)
// Conta quantas dispensações foram registradas HOJE, direto do back-end
// (GET /dispensacoes), e mostra o número no cartão do Início.
//   - Atualiza sozinho (a cada 30 s, ao voltar para a aba e ao voltar pelo botão "voltar")
//   - Zera às 00:00: cada dia começa uma contagem nova
// ============================================================

const API_DISPENSACOES: string = "https://farmahosp-bh74.onrender.com/dispensacoes";

// De quanto em quanto tempo o número é conferido de novo
const INTERVALO_KPI_MS: number = 30000;

// Só precisamos de duas colunas de cada linha do histórico
// (o back-end envia uma linha por dispensação, com os itens dentro de "medicamentos")
interface LinhaHistorico {
  dispensacao_id: number;
  data_hora: string; // "DD/MM/YYYY, HH:MM:SS"
}

// Já conseguimos carregar o número pelo menos uma vez?
let jaCarregou: boolean = false;

// "06/12/2026" (data de hoje no mesmo formato que o back-end usa em data_hora)
function dataDeHojeNoFormatoDoBackend(): string {
  const hoje = new Date();
  const dia = String(hoje.getDate()).padStart(2, "0");
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}/${hoje.getFullYear()}`;
}

// Pergunta ao back-end e conta as dispensações de hoje
export async function contarDispensacoesHoje(): Promise<number> {
  const resposta = await fetch(API_DISPENSACOES);
  if (!resposta.ok) throw new Error(`Falha ao listar dispensações (status ${resposta.status}).`);

  const dados: unknown = await resposta.json();
  if (!Array.isArray(dados)) return 0;

  const hoje = dataDeHojeNoFormatoDoBackend(); // a cada chamada pega o dia ATUAL (vira sozinho à meia-noite)
  // O Set evita contar duas vezes o mesmo id (protege caso o back-end volte a mandar uma linha por item)
  const ids = new Set<number>();
  (dados as LinhaHistorico[]).forEach((linha) => {
    if (String(linha.data_hora ?? "").startsWith(hoje)) ids.add(Number(linha.dispensacao_id));
  });
  return ids.size;
}

// Escreve o número e o texto de rodapé no cartão do KPI
async function atualizarKpi(): Promise<void> {
  const valor = document.getElementById("kpi-dispensacoes-valor");
  const rodape = document.getElementById("kpi-dispensacoes-rodape");
  if (!valor || !rodape) return;

  try {
    const quantidade = await contarDispensacoesHoje();
    jaCarregou = true;

    valor.textContent = quantidade.toLocaleString("pt-BR");
    rodape.textContent =
      quantidade === 0
        ? "Nenhuma dispensação ainda"
        : quantidade === 1
          ? "1 dispensação registrada hoje"
          : `${quantidade} dispensações registradas hoje`;

    // Verde quando já houve dispensação (classe que já existe no CSS)
    rodape.className = "kpi__rodape" + (quantidade > 0 ? " kpi__rodape--positivo" : "");
  } catch (erro) {
    console.error(erro);
    // Se já havia um número na tela, mantém; senão, avisa
    if (!jaCarregou) {
      valor.textContent = "—";
      rodape.textContent = "Não foi possível carregar";
      rodape.className = "kpi__rodape";
    }
  }
}

// Agenda uma atualização para a próxima meia-noite (00:00) e repete todo dia
function agendarViradaDoDia(): void {
  const agora = new Date();
  const proximaMeiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, 0, 0, 0, 0);
  // +500 ms de folga para garantir que já é o dia novo
  const espera = proximaMeiaNoite.getTime() - agora.getTime() + 500;

  window.setTimeout(() => {
    void atualizarKpi(); // zera o contador do novo dia
    agendarViradaDoDia(); // agenda a próxima virada
  }, espera);
}

// Liga o KPI: mostra o valor agora e mantém atualizado
export function iniciarKpiDispensacoes(): void {
  const valor = document.getElementById("kpi-dispensacoes-valor");
  const rodape = document.getElementById("kpi-dispensacoes-rodape");
  if (valor) valor.textContent = "—";
  if (rodape) rodape.textContent = "Carregando...";

  void atualizarKpi();
  agendarViradaDoDia();

  // Voltou para esta aba/página (botão "voltar" ou troca de aba) -> confere de novo
  window.addEventListener("pageshow", () => void atualizarKpi());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void atualizarKpi();
  });

  // Confere de tempos em tempos (pega dispensações feitas em outra aba, outro navegador ou outro computador)
  window.setInterval(() => void atualizarKpi(), INTERVALO_KPI_MS);
}