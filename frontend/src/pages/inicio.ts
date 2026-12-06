// ============================================================
// inicio.ts - Página "Início" (FarmaHosp)
// Responsável por:
//   1) KPIs de estoque: calculados com os medicamentos do catálogo (API)
//      (o KPI "Dispensações hoje" é controlado só pelo dispensacaoHoje.ts)
//   2) "Relação de Medicamentos": gráfico de rosca (% por categoria)
//   3) "Prescrições": fila que vem do BACK-END, consultada a cada 5 segundos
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

// ALTERADO: de quanto em quanto tempo o Início pergunta ao back-end se chegaram prescrições novas (1 minuto)
const INTERVALO_PRESCRICOES_MS: number = 60000;

// ---------- Categorias dos medicamentos ----------
// O banco NÃO tem coluna de categoria. Por isso a categoria é descoberta pelo NOME do
// medicamento: se o nome contém uma das "palavras" (sem acento e em minúsculas), ele pertence
// àquela categoria. Para incluir um medicamento novo, basta acrescentar o nome na lista.
// CORES: identidade do site (azul, vinho, verde) + tons neutros azulados, esverdeados e acinzentados.
interface Categoria {
  nome: string;
  cor: string; // cor da fatia no gráfico
  palavras: string[];
}

const CATEGORIAS: Categoria[] = [
  { nome: "Antibióticos", cor: "#0a7cff", palavras: ["amoxicilina", "clavulanato", "ceftriaxona", "meropenem", "vancomicina", "piperacilina", "tazobactam", "cefalexina", "azitromicina", "ciprofloxacino"] },
  // Alteplase é trombolítico; foi agrupado aqui por afinidade (ajuste se preferir outra categoria)
  { nome: "Anticoagulantes", cor: "#8f1218", palavras: ["enoxaparina", "heparina", "alteplase", "varfarina"] },
  { nome: "Analgésicos", cor: "#16a3a3", palavras: ["dipirona", "paracetamol", "tramadol", "morfina", "fentanila", "cetoprofeno", "ibuprofeno"] },
  { nome: "Sedativos e anestésicos", cor: "#5b6b8c", palavras: ["midazolam", "propofol", "diazepam", "cetamina"] },
  { nome: "Cardiovasculares", cor: "#1d6b3a", palavras: ["noradrenalina", "adrenalina", "atropina", "amiodarona", "furosemida"] },
  { nome: "Corticoides", cor: "#3f8f6b", palavras: ["hidrocortisona", "dexametasona", "prednisona", "metilprednisolona"] },
  { nome: "Gastrointestinais", cor: "#6fb7e9", palavras: ["omeprazol", "ondansetrona", "metoclopramida", "buscopan", "escopolamina"] },
  { nome: "Soluções e eletrólitos", cor: "#14323a", palavras: ["soro", "ringer", "glicose", "cloreto"] },
  { nome: "Hormônios", cor: "#9aa7a3", palavras: ["insulina"] },
  { nome: "Hemoderivados", cor: "#b9c4cf", palavras: ["albumina", "imunoglobulina"] },
];

// Tudo que não casar com nenhuma categoria acima cai aqui
const CATEGORIA_OUTROS: Categoria = { nome: "Outros", cor: "#d3dcd9", palavras: [] };

// ---------- Tipos ----------

type Situacao = "ok" | "alerta" | "vencido";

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
  itensEstoque: number; // unidades dentro da validade
  unidadesVencidas: number; // unidades vencidas (ficam fora da conta de estoque)
  lotesAtivos: number; // lotes dentro da validade e com saldo
  categoriasAtivas: number; // categorias com ao menos um lote ativo
  lotesVencidos: number;
  lotesAVencer: number;
  lotesBaixoEstoque: number; // lotes válidos com saldo < LIMITE_BAIXO_ESTOQUE
  categoriasBaixoEstoque: number; // categorias desses lotes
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

// KPIs do catálogo (o KPI "Dispensações hoje" é do dispensacaoHoje.ts)
const kpiEstoqueValor = obter<HTMLElement>("kpi-estoque-valor");
const kpiEstoqueRodape = obter<HTMLElement>("kpi-estoque-rodape");
const kpiAlertasValor = obter<HTMLElement>("kpi-alertas-valor");
const kpiAlertasRodape = obter<HTMLElement>("kpi-alertas-rodape");
const kpiLotesValor = obter<HTMLElement>("kpi-lotes-valor");
const kpiLotesRodape = obter<HTMLElement>("kpi-lotes-rodape");

// Quadro "Relação de Medicamentos"
const roscaEl = obter<HTMLElement>("rosca");

// Quadro "Prescrições"
const listaPrescricoes = obter<HTMLElement>("lista-prescricoes");
const contadorPrescricoes = obter<HTMLElement>("prescricoes-contador");
const avisoPrescricoes = obter<HTMLElement>("prescricoes-aviso");

// ============================================================
// PARTE 1 - KPIs e gráfico (dados do catálogo)
// ============================================================

// Faz um GET e devolve o JSON
async function buscarJSON(url: string): Promise<unknown> {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`Falha em ${url} (status ${resposta.status}).`);
  return resposta.json();
}

// Transforma a lista da API em lotes. Linhas repetidas (mesmo nome + lote + validade) são
// contadas uma vez só: o banco tem dados duplicados por causa do seed e inflaria os números.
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

// Lotes que podem ser usados: dentro da validade e com saldo
function lotesAtivos(lotes: Lote[]): Lote[] {
  return lotes.filter((l) => l.situacao !== "vencido" && l.estoque > 0);
}

// Calcula os números dos KPIs "Itens em estoque", "Alertas de validade" e "Lotes ativos"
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

// Calcula as fatias (% por categoria) com base nas unidades em estoque dentro da validade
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

// Define o texto do rodapé de um KPI e a cor (positivo = verde, negativo = vermelho)
function definirRodape(elemento: HTMLElement, texto: string, tom: "neutro" | "positivo" | "negativo" = "neutro"): void {
  elemento.textContent = texto;
  elemento.className = "kpi__rodape" + (tom === "neutro" ? "" : ` kpi__rodape--${tom}`);
}

// Mostra "—" nos KPIs que dependem do catálogo (enquanto carrega ou se der erro)
function limparKpisDoCatalogo(mensagem: string): void {
  kpiEstoqueValor.textContent = "—";
  kpiAlertasValor.textContent = "—";
  kpiLotesValor.textContent = "—";
  // (o KPI "Itens em estoque" não tem subtexto)
  definirRodape(kpiAlertasRodape, mensagem);
  definirRodape(kpiLotesRodape, mensagem);
}

// Preenche os 3 KPIs do catálogo
function mostrarIndicadores(ind: Indicadores): void {
  // "Itens em estoque": só o número (unidades de lotes dentro da validade)
  kpiEstoqueValor.textContent = formatarNumero(ind.itensEstoque);

  // "Alertas de validade": lotes com saldo que estão vencidos ou vencem em até DIAS_ALERTA dias
  const alertas = ind.lotesVencidos + ind.lotesAVencer;
  kpiAlertasValor.textContent = String(alertas).padStart(2, "0");
  definirRodape(
    kpiAlertasRodape,
    alertas === 0
      ? "Nenhum lote requer revisão"
      : `Requerem revisão: ${ind.lotesVencidos} vencido${ind.lotesVencidos === 1 ? "" : "s"}, ${ind.lotesAVencer} a vencer`,
    alertas === 0 ? "positivo" : "negativo",
  );

  // "Baixo estoque": lotes dentro da validade com menos de LIMITE_BAIXO_ESTOQUE unidades
  kpiLotesValor.textContent = formatarNumero(ind.lotesBaixoEstoque);
  definirRodape(
    kpiLotesRodape,
    `${ind.categoriasBaixoEstoque} ${ind.categoriasBaixoEstoque === 1 ? "categoria" : "categorias"}`,
  );
}

// ---------- Gráfico de rosca (SVG feito à mão, sem bibliotecas) ----------

const SVG_NS: string = "http://www.w3.org/2000/svg";

// 38.456 -> "38,5%"
function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

// Mostra uma mensagem no lugar do gráfico
function avisoNaRosca(texto: string): void {
  roscaEl.innerHTML = "";
  const p = document.createElement("p");
  p.className = "painel__aviso";
  p.textContent = texto;
  roscaEl.appendChild(p);
}

// Desenha a rosca + legenda no formato "classe - unidades (espaço) %"
function desenharRosca(fatias: Fatia[], total: number): void {
  roscaEl.innerHTML = "";
  if (fatias.length === 0 || total === 0) {
    avisoNaRosca("Nenhum medicamento em estoque dentro da validade.");
    return;
  }

  // --- Gráfico ---
  const grafico = document.createElement("div");
  grafico.className = "rosca__grafico";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Gráfico de rosca com a porcentagem de cada categoria de medicamentos em estoque");

  // Raio 15,915 faz a circunferência valer 100: o "comprimento" de cada fatia é a própria %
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

  svg.appendChild(criarCirculo("#eef2f0")); // trilho cinza ao fundo

  // 25 = começa no topo (12 horas) e segue no sentido horário
  let acumulado = 0;
  fatias.forEach((f) => {
    const arco = criarCirculo(f.categoria.cor);
    arco.setAttribute("stroke-dasharray", `${f.percentual} ${100 - f.percentual}`);
    arco.setAttribute("stroke-dashoffset", String(25 - acumulado));
    acumulado += f.percentual;
    // Texto que aparece ao passar o mouse sobre a fatia
    const dica = document.createElementNS(SVG_NS, "title");
    dica.textContent = `${f.categoria.nome} - ${formatarNumero(f.unidades)} un. (${formatarPercentual(f.percentual)})`;
    arco.appendChild(dica);
    svg.appendChild(arco);
  });
  grafico.appendChild(svg);

  // Total no centro da rosca
  const centro = document.createElement("div");
  centro.className = "rosca__centro";
  const totalEl = document.createElement("strong");
  totalEl.textContent = formatarNumero(total);
  const rotulo = document.createElement("span");
  rotulo.textContent = "unidades";
  centro.append(totalEl, rotulo);
  grafico.appendChild(centro);

  // --- Legenda: cor, "classe - unidades", espaço e % ---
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

// Busca o catálogo e atualiza os 3 KPIs + o gráfico
async function atualizarPainel(): Promise<void> {
  // 1) Busca os dados (se falhar, avisa e para)
  let dados: unknown;
  try {
    dados = await buscarJSON(API_MEDICAMENTOS);
  } catch (erro) {
    limparKpisDoCatalogo("Falha ao carregar");
    avisoNaRosca("Não foi possível carregar os medicamentos. Verifique a conexão.");
    console.error(erro);
    return;
  }

  // 2) Calcula e desenha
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

// Prescrições na tela agora (SEM limite: todas as pendentes aparecem; o quadro tem rolagem)
let prescricoes: Prescricao[] = [];

// True enquanto o aviso do quadro é de conexão ("carregando..." ou erro).
// Assim, quando a busca dá certo, só apagamos esse aviso e não outros (ex.: "todos os leitos ocupados")
let avisoDeConexao: boolean = false;

// NOVO: true enquanto um pedido ao back-end está em andamento.
// Evita acumular pedidos quando o servidor demora (ex.: acordando) e o intervalo é de só 5 segundos
let buscandoPrescricoes: boolean = false;

// NOVO: "assinatura" da lista que está desenhada (os ids, na ordem). Se a próxima busca trouxer
// a mesma lista, não redesenhamos: só atualizamos o "há X min". Assim a rolagem e o foco não se perdem.
let assinaturaDesenhada: string | null = null;

// NOVO: atualiza só o texto "há X min" dos cards que já estão na tela
function atualizarTempos(): void {
  listaPrescricoes.querySelectorAll<HTMLTimeElement>("time.presc__tempo").forEach((elemento) => {
    const data = new Date(elemento.dateTime);
    if (!Number.isNaN(data.getTime())) elemento.textContent = tempoRelativo(data);
  });
}

// Redesenha as prescrições (a mais antiga primeiro = prioridade), mas só se a lista mudou
function desenharPrescricoes(): void {
  contadorPrescricoes.textContent = `${prescricoes.length} ${prescricoes.length === 1 ? "pendente" : "pendentes"}`;

  const ordenadas = ordenarPorPrioridade(prescricoes);
  const assinatura = ordenadas.map((p) => p.id).join(",");
  if (assinatura === assinaturaDesenhada) {
    atualizarTempos();
    return;
  }
  assinaturaDesenhada = assinatura;

  // Guarda a posição da rolagem para devolvê-la depois de redesenhar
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
    const cartao = document.createElement("li");
    cartao.className = `presc presc--${p.setor === "UTI" ? "uti" : "enfermaria"}`;

    // O card inteiro é um link: clicar leva à aba Dispensação
    const link = document.createElement("a");
    link.className = "presc__link";
    link.href = urlDaPrescricao(p.id);
    link.setAttribute("aria-label", `Abrir na Dispensação: ${p.setorNome ?? p.setor}, leito ${p.leito}, paciente ${p.paciente}`);

    // Topo: setor, leito e há quanto tempo chegou
    const topo = document.createElement("div");
    topo.className = "presc__topo";
    const setor = document.createElement("span");
    setor.className = "presc__setor";
    setor.textContent = p.setorNome ?? p.setor; // nome do setor enviado pelo back-end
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

  // Devolve a rolagem para onde estava (assim uma prescrição nova não "puxa" a lista para o topo)
  listaPrescricoes.scrollTop = posicaoRolagem;
}

// Busca as prescrições no back-end e redesenha o quadro
async function recarregarPrescricoes(): Promise<void> {
  // Se o pedido anterior ainda não terminou, pula este ciclo
  if (buscandoPrescricoes) return;
  buscandoPrescricoes = true;
  try {
    prescricoes = await buscarPrescricoes();
    // Deu certo: se o aviso era de conexão (carregando ou erro), apaga
    if (avisoDeConexao) {
      avisoPrescricoes.textContent = "";
      avisoDeConexao = false;
    }
  } catch (erro) {
    // Falhou: avisa e mantém a lista anterior na tela; a próxima consulta tenta de novo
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

// Antes dos dados chegarem, mostra "—" nos KPIs do catálogo
limparKpisDoCatalogo("Carregando...");
avisoNaRosca("Carregando medicamentos... (o servidor pode levar alguns segundos para acordar)");

// O botão "Simular nova prescrição" e a nota de exemplo não existem mais: esconde o que sobrou no HTML
// (se quiser, apague do inicio.html os elementos #btn-simular e #prescricoes-nota)
document.getElementById("btn-simular")?.setAttribute("hidden", "");
document.getElementById("prescricoes-nota")?.setAttribute("hidden", "");

// O primeiro carregamento pode demorar (o servidor "acorda")
avisoPrescricoes.textContent = "Carregando prescrições... (o servidor pode levar alguns segundos para acordar)";
avisoDeConexao = true;

// KPI "Itens em estoque": sem subtexto, só título e número
kpiEstoqueRodape.hidden = true;

// Transforma um cartão de KPI em link (funciona com mouse e teclado)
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

// Cada KPI leva a uma página (o catalogo.ts lê ?situacao= e aplica os filtros)
const cartoesKpi = document.querySelectorAll<HTMLElement>(".kpi");
tornarKpiClicavel(kpiEstoqueValor.closest<HTMLElement>(".kpi"), "./catalogo.html", "Abrir o Catálogo de Medicamentos");
tornarKpiClicavel(kpiAlertasValor.closest<HTMLElement>(".kpi"), "./catalogo.html?situacao=criticos", "Ver vencidos e perto do vencimento");
tornarKpiClicavel(kpiLotesValor.closest<HTMLElement>(".kpi"), "./catalogo.html?situacao=baixo-estoque", `Ver medicamentos com menos de ${LIMITE_BAIXO_ESTOQUE} unidades`);
tornarKpiClicavel(cartoesKpi[3], "./historico.html", "Abrir o Histórico de dispensações");

void recarregarPrescricoes();
void atualizarPainel();

// KPI "Dispensações hoje": conta o dia, atualiza a cada dispensação e zera à 00:00
iniciarKpiDispensacoes();

// Atualiza KPIs e gráfico de minuto em minuto, e também quando o usuário volta para a aba
window.setInterval(atualizarPainel, INTERVALO_ATUALIZACAO_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void atualizarPainel();
    void recarregarPrescricoes(); // ao voltar para a aba, já busca o que chegou enquanto ela estava em segundo plano
  }
});
// Voltando pelo botão "voltar" do navegador a página pode vir do cache: atualiza os KPIs na hora
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted) void atualizarPainel();
});
// ALTERADO: pergunta ao back-end por prescrições novas a cada 5 s (isso também atualiza o "há X min")
window.setInterval(() => void recarregarPrescricoes(), INTERVALO_PRESCRICOES_MS);

// Torna este arquivo um módulo (cada página tem seu próprio escopo)
export {};