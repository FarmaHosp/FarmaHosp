// ============================================================
// inicio.ts - Página "Início" (FarmaHosp)
// Responsável por:
//   1) KPIs de estoque: calculados com os medicamentos do catálogo (API)
//      (o KPI "Dispensações hoje" é controlado só pelo dispensacaoHoje.ts)
//   2) "Relação de Medicamentos": gráfico de rosca (% por categoria)
//   3) "Prescrições": fila que vem do BACK-END, consultada periodicamente
//      e SEM limite de prescrições (cards clicáveis -> aba Dispensação)
// ============================================================

// As prescrições vêm do módulo compartilhado (o mesmo usado pela Dispensação)
import {
  buscarPrescricoes,
  ordenarPorPrioridade,
  tempoRelativo,
  urlDaPrescricao,
  type Prescricao,
} from "./prescricoes.js";

// KPI "Dispensações hoje" (conta o dia e zera à 00:00)
import { iniciarKpiDispensacoes } from "./dispensacaoHoje.js";

// ---------- Configurações ----------

// Endereço da API (back-end)
const API_BASE: string = "https://farmahosp-bh74.onrender.com";
const API_MEDICAMENTOS: string = `${API_BASE}/medicamentos`;

// Lote que vence em até X dias recebe o alerta de validade
const DIAS_ALERTA: number = 30;

// Lotes com saldo MENOR que isto entram no KPI "Baixo estoque" (mesmo limite do catalogo.ts)
const LIMITE_BAIXO_ESTOQUE: number = 20;

// De quanto em quanto tempo os KPIs e o gráfico se atualizam sozinhos (15 segundos)
const INTERVALO_ATUALIZACAO_MS: number = 15000;

// De quanto em quanto tempo o Início pergunta ao back-end se chegaram prescrições novas (1 minuto)
const INTERVALO_PRESCRICOES_MS: number = 60000;

// ---------- Categorias dos medicamentos ----------
interface Categoria {
  nome: string;
  cor: string; // cor da fatia no gráfico
  palavras: string[];
}

const CATEGORIAS: Categoria[] = [
  { nome: "Antibióticos", cor: "#0a7cff", palavras: ["amoxicilina", "clavulanato", "ceftriaxona", "meropenem", "vancomicina", "piperacilina", "tazobactam", "cefalexina", "azitromicina", "ciprofloxacino"] },
  // Alteplase é trombolítico; foi agrupado aqui por afinidade (ajuste se preferir outra categoria)
  { nome: "Anticoagulantes", cor: "#8f1218", palavras: ["enoxaparina", "heparina", "alteplase", "varfarina"] },
  { nome: "Analgésicos", cor: "#13c8f5", palavras: ["dipirona", "paracetamol", "tramadol", "morfina", "fentanila", "cetoprofeno", "ibuprofeno"] },
  { nome: "Sedativos e anestésicos", cor: "#5b6b8c", palavras: ["midazolam", "propofol", "diazepam", "cetamina"] },
  { nome: "Cardiovasculares", cor: "#1d6b3a", palavras: ["noradrenalina", "adrenalina", "atropina", "amiodarona", "furosemida"] },
  { nome: "Corticoides", cor: "#3f8f6b", palavras: ["hidrocortisona", "dexametasona", "prednisona", "metilprednisolona"] },
  { nome: "Gastrointestinais", cor: "#6fb7e9", palavras: ["omeprazol", "ondansetrona", "metoclopramida", "buscopan", "escopolamina"] },
  { nome: "Soluções e eletrólitos", cor: "#14323a", palavras: ["soro", "ringer", "glicose", "cloreto"] },
  { nome: "Hormônios", cor: "#ff7b0f", palavras: ["insulina"] },
  { nome: "Hemoderivados", cor: "#b9c4cf", palavras: ["albumina", "imunoglobulina"] },
];

// Tudo que não casar com nenhuma categoria acima cai aqui
const CATEGORIA_OUTROS: Categoria = { nome: "Outros", cor: "#d3dcd9", palavras: [] };

// ---------- Tipos ----------

type Situacao = "ok" | "alerta" | "vencido";
type ChaveSetor = "clinica-medica" | "enfermaria" | "uti-adulto";

// Formato que a API envia (colunas da tabela "medicamentos")
interface MedicamentoAPI {
  id: number;
  nome: string;
  lote: string;
  validade: string; // "2027-11-20T00:00:00.000Z"
  preco: string | number;
  estoque: number;
}

// Cada linha da tabela é um LOTE de um medicamento
interface Lote {
  id: number;
  nome: string;
  lote: string;
  validade: string;
  estoque: number;
  situacao: Situacao;
  categoria: Categoria;
}

// Números exibidos nos 3 primeiros KPIs
interface Indicadores {
  itensEstoque: number;
  unidadesVencidas: number;
  lotesAtivos: number;
  categoriasAtivas: number;
  lotesVencidos: number;
  lotesAVencer: number;
  lotesBaixoEstoque: number;
  categoriasBaixoEstoque: number;
}

// Uma fatia do gráfico de rosca
interface Fatia {
  categoria: Categoria;
  unidades: number;
  percentual: number; // 0 a 100
}

// ---------- Funções de apoio ----------

// Busca um elemento pelo id e avisa com clareza se ele não existir no HTML
function obter<T extends HTMLElement>(id: string): T {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no HTML.`);
  return elemento as T;
}

// Remove acentos e maiúsculas (para comparar nomes)
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Normaliza o nome/código do setor vindo do back-end ("CLINICA_MEDICA", "UTI_ADULTO", "Enfermaria" etc.)
function normalizarSetor(texto: string): string {
  return normalizar(texto).replace(/[_-]+/g, " ").trim();
}

// Identifica a chave de estilo do setor ("clinica-medica", "enfermaria" ou "uti-adulto")
function identificarSetor(p: Prescricao): ChaveSetor {
  const combinado = normalizarSetor(`${p.setor ?? ""} ${p.setorNome ?? ""}`);

  if (combinado.includes("uti")) return "uti-adulto";
  if (combinado.includes("clinica")) return "clinica-medica";
  return "enfermaria";
}

// Formata o texto exibido na pílula do setor caso venha apenas o código/enum do banco
function formatarRotuloSetor(setor?: string): string {
  const limpo = normalizarSetor(setor ?? "");

  if (limpo.includes("clinica")) return "Clínica Médica";
  if (limpo.includes("uti")) return "UTI Adulto";
  if (limpo.includes("enfermaria")) return "Enfermaria";

  return setor ?? "Enfermaria";
}

// 1248 -> "1.248"
function formatarNumero(valor: number): string {
  return valor.toLocaleString("pt-BR");
}

// Descobre se o lote está válido, perto de vencer ou vencido
function calcularSituacao(dataISO: string): Situacao {
  const [ano, mes, dia] = dataISO.slice(0, 10).split("-").map(Number);
  const validade = new Date(ano, mes - 1, dia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dias = Math.round((validade.getTime() - hoje.getTime()) / 86400000);
  if (dias < 0) return "vencido";
  if (dias <= DIAS_ALERTA) return "alerta";
  return "ok";
}

// Procura a categoria de um medicamento pelo nome
function classificar(nome: string): Categoria {
  const nomeLimpo = normalizar(nome);
  return CATEGORIAS.find((c) => c.palavras.some((p) => nomeLimpo.includes(p))) ?? CATEGORIA_OUTROS;
}

// ---------- Referências aos elementos da tela ----------

const kpiEstoqueValor = obter<HTMLElement>("kpi-estoque-valor");
const kpiEstoqueRodape = obter<HTMLElement>("kpi-estoque-rodape");
const kpiAlertasValor = obter<HTMLElement>("kpi-alertas-valor");
const kpiAlertasRodape = obter<HTMLElement>("kpi-alertas-rodape");
const kpiLotesValor = obter<HTMLElement>("kpi-lotes-valor");
const kpiLotesRodape = obter<HTMLElement>("kpi-lotes-rodape");

const roscaEl = obter<HTMLElement>("rosca");

const listaPrescricoes = obter<HTMLElement>("lista-prescricoes");
const contadorPrescricoes = obter<HTMLElement>("prescricoes-contador");
const avisoPrescricoes = obter<HTMLElement>("prescricoes-aviso");

// ============================================================
// PARTE 1 - KPIs e gráfico (dados do catálogo)
// ============================================================

async function buscarJSON(url: string): Promise<unknown> {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`Falha em ${url} (status ${resposta.status}).`);
  return resposta.json();
}

function montarLotes(dados: unknown): Lote[] {
  if (!Array.isArray(dados)) throw new Error("Resposta inesperada da API de medicamentos.");
  const vistos = new Set<string>();
  return (dados as MedicamentoAPI[])
    .slice()
    .sort((a, b) => a.id - b.id)
    .filter((m) => {
      const chave = `${m.nome}|${m.lote}|${m.validade.slice(0, 10)}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    })
    .map((m) => ({
      id: m.id,
      nome: m.nome,
      lote: m.lote,
      validade: m.validade,
      estoque: Number(m.estoque),
      situacao: calcularSituacao(m.validade),
      categoria: classificar(m.nome),
    }));
}

function lotesAtivos(lotes: Lote[]): Lote[] {
  return lotes.filter((l) => l.situacao !== "vencido" && l.estoque > 0);
}

function calcularIndicadores(lotes: Lote[]): Indicadores {
  const ativos = lotesAtivos(lotes);
  const comSaldo = lotes.filter((l) => l.estoque > 0);
  const vencidos = comSaldo.filter((l) => l.situacao === "vencido");
  const baixos = ativos.filter((l) => l.estoque < LIMITE_BAIXO_ESTOQUE);
  return {
    itensEstoque: ativos.reduce((soma, l) => soma + l.estoque, 0),
    unidadesVencidas: vencidos.reduce((soma, l) => soma + l.estoque, 0),
    lotesAtivos: ativos.length,
    categoriasAtivas: new Set(ativos.map((l) => l.categoria.nome)).size,
    lotesVencidos: vencidos.length,
    lotesAVencer: comSaldo.filter((l) => l.situacao === "alerta").length,
    lotesBaixoEstoque: baixos.length,
    categoriasBaixoEstoque: new Set(baixos.map((l) => l.categoria.nome)).size,
  };
}

function calcularFatias(lotes: Lote[]): { fatias: Fatia[]; total: number } {
  const porCategoria = new Map<string, Fatia>();
  let total = 0;
  lotesAtivos(lotes).forEach((l) => {
    total += l.estoque;
    const atual = porCategoria.get(l.categoria.nome);
    if (atual) atual.unidades += l.estoque;
    else porCategoria.set(l.categoria.nome, { categoria: l.categoria, unidades: l.estoque, percentual: 0 });
  });
  const fatias = Array.from(porCategoria.values())
    .map((f) => ({ ...f, percentual: total > 0 ? (f.unidades / total) * 100 : 0 }))
    .sort((a, b) => b.unidades - a.unidades);
  return { fatias, total };
}

function definirRodape(elemento: HTMLElement, texto: string, tom: "neutro" | "positivo" | "negativo" = "neutro"): void {
  elemento.textContent = texto;
  elemento.className = "kpi__rodape" + (tom === "neutro" ? "" : ` kpi__rodape--${tom}`);
}

function limparKpisDoCatalogo(mensagem: string): void {
  kpiEstoqueValor.textContent = "—";
  kpiAlertasValor.textContent = "—";
  kpiLotesValor.textContent = "—";
  definirRodape(kpiAlertasRodape, mensagem);
  definirRodape(kpiLotesRodape, mensagem);
}

function mostrarIndicadores(ind: Indicadores): void {
  kpiEstoqueValor.textContent = formatarNumero(ind.itensEstoque);

  const alertas = ind.lotesVencidos + ind.lotesAVencer;
  kpiAlertasValor.textContent = String(alertas).padStart(2, "0");
  definirRodape(
    kpiAlertasRodape,
    alertas === 0
      ? "Nenhum lote requer revisão"
      : `Requerem revisão: ${ind.lotesVencidos} vencido${ind.lotesVencidos === 1 ? "" : "s"}, ${ind.lotesAVencer} a vencer`,
    alertas === 0 ? "positivo" : "negativo",
  );

  kpiLotesValor.textContent = formatarNumero(ind.lotesBaixoEstoque);
  definirRodape(
    kpiLotesRodape,
    `${ind.categoriasBaixoEstoque} ${ind.categoriasBaixoEstoque === 1 ? "categoria" : "categorias"}`,
  );
}

// ---------- Gráfico de rosca (SVG feito à mão, sem bibliotecas) ----------

const SVG_NS: string = "http://www.w3.org/2000/svg";

function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function avisoNaRosca(texto: string): void {
  roscaEl.innerHTML = "";
  const p = document.createElement("p");
  p.className = "painel__aviso";
  p.textContent = texto;
  roscaEl.appendChild(p);
}

function desenharRosca(fatias: Fatia[], total: number): void {
  roscaEl.innerHTML = "";
  if (fatias.length === 0 || total === 0) {
    avisoNaRosca("Nenhum medicamento em estoque dentro da validade.");
    return;
  }

  const grafico = document.createElement("div");
  grafico.className = "rosca__grafico";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Gráfico de rosca com a porcentagem de cada categoria de medicamentos em estoque");

  const RAIO = 15.915;
  const criarCirculo = (cor: string): SVGCircleElement => {
    const c = document.createElementNS(SVG_NS, "circle") as SVGCircleElement;
    c.setAttribute("cx", "21");
    c.setAttribute("cy", "21");
    c.setAttribute("r", String(RAIO));
    c.setAttribute("fill", "none");
    c.setAttribute("stroke", cor);
    c.setAttribute("stroke-width", "6");
    return c;
  };

  svg.appendChild(criarCirculo("#eef2f0"));

  let acumulado = 0;
  fatias.forEach((f) => {
    const arco = criarCirculo(f.categoria.cor);
    arco.setAttribute("stroke-dasharray", `${f.percentual} ${100 - f.percentual}`);
    arco.setAttribute("stroke-dashoffset", String(25 - acumulado));
    acumulado += f.percentual;
    const dica = document.createElementNS(SVG_NS, "title");
    dica.textContent = `${f.categoria.nome} - ${formatarNumero(f.unidades)} un. (${formatarPercentual(f.percentual)})`;
    arco.appendChild(dica);
    svg.appendChild(arco);
  });
  grafico.appendChild(svg);

  const centro = document.createElement("div");
  centro.className = "rosca__centro";
  const totalEl = document.createElement("strong");
  totalEl.textContent = formatarNumero(total);
  const rotulo = document.createElement("span");
  rotulo.textContent = "unidades";
  centro.append(totalEl, rotulo);
  grafico.appendChild(centro);

  const legenda = document.createElement("ul");
  legenda.className = "rosca__legenda";
  fatias.forEach((f) => {
    const unidadesFormatadas = `${formatarNumero(f.unidades)} un.`;
    const pctFormatado = formatarPercentual(f.percentual);

    const item = document.createElement("li");

    const bolinha = document.createElement("span");
    bolinha.className = "rosca__cor";
    bolinha.style.backgroundColor = f.categoria.cor;

    const texto = document.createElement("span");
    texto.className = "rosca__item-texto";
    texto.title = `${f.categoria.nome} - ${unidadesFormatadas} (${pctFormatado})`;

    const nome = document.createElement("span");
    nome.textContent = f.categoria.nome;

    const unidades = document.createElement("span");
    unidades.className = "rosca__item-unidades";
    unidades.textContent = ` - ${unidadesFormatadas}`;

    texto.append(nome, unidades);

    const espaco = document.createElement("span");
    espaco.className = "rosca__espaco";
    espaco.setAttribute("aria-hidden", "true");

    const pct = document.createElement("strong");
    pct.className = "rosca__pct";
    pct.textContent = pctFormatado;

    item.append(bolinha, texto, espaco, pct);
    legenda.appendChild(item);
  });

  roscaEl.append(grafico, legenda);
}

async function atualizarPainel(): Promise<void> {
  let dados: unknown;
  try {
    dados = await buscarJSON(API_MEDICAMENTOS);
  } catch (erro) {
    limparKpisDoCatalogo("Falha ao carregar");
    avisoNaRosca("Não foi possível carregar os medicamentos. Verifique a conexão.");
    console.error(erro);
    return;
  }

  try {
    const lotes = montarLotes(dados);
    mostrarIndicadores(calcularIndicadores(lotes));
    const { fatias, total } = calcularFatias(lotes);
    desenharRosca(fatias, total);
  } catch (erro) {
    limparKpisDoCatalogo("Dados inválidos");
    avisoNaRosca("Não foi possível interpretar os medicamentos.");
    console.error(erro);
  }
}

// ============================================================
// PARTE 2 - Quadro "Prescrições" (vêm do back-end; cards clicáveis -> Dispensação)
// ============================================================

let prescricoes: Prescricao[] = [];
let avisoDeConexao: boolean = false;
let buscandoPrescricoes: boolean = false;
let assinaturaDesenhada: string | null = null;

function atualizarTempos(): void {
  listaPrescricoes.querySelectorAll<HTMLTimeElement>("time.presc__tempo").forEach((elemento) => {
    const data = new Date(elemento.dateTime);
    if (!Number.isNaN(data.getTime())) elemento.textContent = tempoRelativo(data);
  });
}

function desenharPrescricoes(): void {
  contadorPrescricoes.textContent = `${prescricoes.length} ${prescricoes.length === 1 ? "pendente" : "pendentes"}`;

  const ordenadas = ordenarPorPrioridade(prescricoes);
  const assinatura = ordenadas.map((p) => p.id).join(",");
  if (assinatura === assinaturaDesenhada) {
    atualizarTempos();
    return;
  }
  assinaturaDesenhada = assinatura;

  const posicaoRolagem = listaPrescricoes.scrollTop;
  listaPrescricoes.innerHTML = "";

  if (ordenadas.length === 0) {
    const vazio = document.createElement("li");
    vazio.className = "presc__vazio";
    vazio.textContent = "Nenhuma prescrição pendente.";
    listaPrescricoes.appendChild(vazio);
    return;
  }

  ordenadas.forEach((p) => {
    const chaveSetor = identificarSetor(p);
    const rotuloSetor = p.setorNome ?? formatarRotuloSetor(p.setor);

    const cartao = document.createElement("li");
    cartao.className = `presc presc--${chaveSetor} card-setor--${chaveSetor}`;

    // O card inteiro é um link: clicar leva à aba Dispensação
    const link = document.createElement("a");
    link.className = "presc__link";
    link.href = urlDaPrescricao(p.id);
    link.setAttribute("aria-label", `Abrir na Dispensação: ${rotuloSetor}, leito ${p.leito}, paciente ${p.paciente}`);

    // Topo: setor, leito e há quanto tempo chegou
    const topo = document.createElement("div");
    topo.className = "presc__topo";
    const setor = document.createElement("span");
    setor.className = `presc__setor setor--${chaveSetor}`;
    setor.textContent = rotuloSetor;
    const leito = document.createElement("strong");
    leito.className = "presc__leito";
    leito.textContent = `Leito ${String(p.leito).padStart(2, "0")}`;
    const tempo = document.createElement("time");
    tempo.className = "presc__tempo";
    tempo.dateTime = p.recebidaEm.toISOString();
    tempo.textContent = tempoRelativo(p.recebidaEm);
    topo.append(setor, leito, tempo);

    // Nome do paciente internado naquele leito
    const paciente = document.createElement("p");
    paciente.className = "presc__paciente";
    paciente.append("Paciente: ");
    const nomePaciente = document.createElement("strong");
    nomePaciente.textContent = p.paciente;
    paciente.appendChild(nomePaciente);

    // Medicamentos prescritos
    const meds = document.createElement("ul");
    meds.className = "presc__meds";
    p.itens
      .filter((i) => i.restante > 0)
      .forEach((i) => {
        const li = document.createElement("li");
        li.textContent = `${i.nome} — ${i.restante} un.`;
        meds.appendChild(li);
      });

    // Dica visual de que o card é clicável
    const acao = document.createElement("span");
    acao.className = "presc__acao";
    acao.textContent = "Abrir na Dispensação →";

    link.append(topo, paciente, meds, acao);
    cartao.appendChild(link);
    listaPrescricoes.appendChild(cartao);
  });

  listaPrescricoes.scrollTop = posicaoRolagem;
}

async function recarregarPrescricoes(): Promise<void> {
  if (buscandoPrescricoes) return;
  buscandoPrescricoes = true;
  try {
    prescricoes = await buscarPrescricoes();
    if (avisoDeConexao) {
      avisoPrescricoes.textContent = "";
      avisoDeConexao = false;
    }
  } catch (erro) {
    avisoPrescricoes.textContent = "Não foi possível carregar as prescrições. Tentando novamente...";
    avisoDeConexao = true;
    console.error(erro);
  } finally {
    buscandoPrescricoes = false;
  }
  desenharPrescricoes();
}

// ============================================================
// Início
// ============================================================

limparKpisDoCatalogo("Carregando...");
avisoNaRosca("Carregando medicamentos... (o servidor pode levar alguns segundos para acordar)");

document.getElementById("btn-simular")?.setAttribute("hidden", "");
document.getElementById("prescricoes-nota")?.setAttribute("hidden", "");

avisoPrescricoes.textContent = "Carregando prescrições... (o servidor pode levar alguns segundos para acordar)";
avisoDeConexao = true;

kpiEstoqueRodape.hidden = true;

function tornarKpiClicavel(cartao: HTMLElement | null | undefined, destino: string, dica: string): void {
  if (!cartao) return;
  cartao.classList.add("kpi--clicavel");
  cartao.tabIndex = 0;
  cartao.setAttribute("role", "link");
  cartao.title = dica;
  const ir = (): void => {
    window.location.href = destino;
  };
  cartao.addEventListener("click", ir);
  cartao.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      ir();
    }
  });
}

const cartoesKpi = document.querySelectorAll<HTMLElement>(".kpi");
tornarKpiClicavel(kpiEstoqueValor.closest<HTMLElement>(".kpi"), "./catalogo.html", "Abrir o Catálogo de Medicamentos");
tornarKpiClicavel(kpiAlertasValor.closest<HTMLElement>(".kpi"), "./catalogo.html?situacao=criticos", "Ver vencidos e perto do vencimento");
tornarKpiClicavel(kpiLotesValor.closest<HTMLElement>(".kpi"), "./catalogo.html?situacao=baixo-estoque", `Ver medicamentos com menos de ${LIMITE_BAIXO_ESTOQUE} unidades`);
tornarKpiClicavel(cartoesKpi[3], "./historico.html", "Abrir o Histórico de dispensações");

void recarregarPrescricoes();
void atualizarPainel();

iniciarKpiDispensacoes();

window.setInterval(atualizarPainel, INTERVALO_ATUALIZACAO_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void atualizarPainel();
    void recarregarPrescricoes();
  }
});
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted) void atualizarPainel();
});
window.setInterval(() => void recarregarPrescricoes(), INTERVALO_PRESCRICOES_MS);

export {};