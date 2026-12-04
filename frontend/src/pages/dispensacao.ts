// ============================================================
// dispensacao.ts - Página "Dispensação de Fármacos" (FarmaHosp)
// Fluxo:
//   1) Ao abrir, mostra as PRESCRIÇÕES recebidas na fila (a mais antiga primeiro).
//   2) Ao clicar numa prescrição, abre a tela de dispensação com setor, leito, paciente
//      e medicamentos EXATAMENTE como vieram da prescrição recebida.
//   3) Check-in -> associa ao usuário logado -> registra a dispensação -> a prescrição sai da fila.
// ============================================================

// As prescrições vêm do módulo compartilhado (o mesmo usado pela página Início)
import {
  CHAVE_PRESCRICOES,
  buscarPrescricoes,
  ordenarPorPrioridade,
  removerPrescricao,
  tempoRelativo,
  type Prescricao,
  type Setor,
} from "./prescricoes.js";

// Endereços da API (back-end)
const API_BASE: string = "https://farmahosp-bh74.onrender.com";
const API_MEDICAMENTOS: string = `${API_BASE}/medicamentos`;
const API_DISPENSACOES: string = `${API_BASE}/dispensacoes`;

// Chave local para espelhar as dispensações registradas com o usuário logado
const CHAVE_HISTORICO_DISPENSACOES: string = "farmahosp_historico_dispensacoes";

// ============================================================================
// [BLOCO DE TESTE — USUÁRIO LOGADO SIMULADO]
// ----------------------------------------------------------------------------
// Para testar a associação da dispensação ao usuário logado e o envio para o
// histórico antes de conectar ao login real (meulogin.ts / auth):
//   - Mude `USAR_USUARIO_TESTE` para `false` quando quiser usar o login real.
//   - Altere os dados de `USUARIO_LOGADO_TESTE` se quiser simular outro operador.
// ============================================================================
interface UsuarioLogado {
  funcionario_id: number;
  nome: string;
  matricula: string;
  email: string;
  status: string;
}

const USAR_USUARIO_TESTE: boolean = true;

const USUARIO_LOGADO_TESTE: UsuarioLogado = {
  funcionario_id: 2,
  nome: "Carlos Eduardo Mendes",
  matricula: "FARM002",
  email: "carlos.mendes@farmahosp.com.br",
  status: "Ativo",
};

function obterUsuarioLogado(): UsuarioLogado | null {
  if (USAR_USUARIO_TESTE) {
    return { ...USUARIO_LOGADO_TESTE };
  }

  // TODO: Substituir pela leitura real da sessão quando integrar o login definitivo
  const bruto =
    window.localStorage.getItem("farmahosp_usuario_logado") ??
    window.sessionStorage.getItem("farmahosp_usuario_logado");
  if (!bruto) return null;

  try {
    const parsed = JSON.parse(bruto) as Record<string, unknown>;
    const idBruto = parsed.funcionario_id ?? parsed.id;
    const funcionarioId = Number(idBruto);
    const nome = String(parsed.nome ?? "").trim();
    const matricula = String(parsed.matricula ?? "").trim();

    if (!Number.isInteger(funcionarioId) || funcionarioId <= 0 || !nome || !matricula) {
      return null;
    }

    return {
      funcionario_id: funcionarioId,
      nome,
      matricula,
      email: String(parsed.email ?? "").trim(),
      status: String(parsed.status ?? "Ativo").trim() || "Ativo",
    };
  } catch {
    return null;
  }
}
// ============================================================================
// [FIM DO BLOCO DE TESTE — USUÁRIO LOGADO SIMULADO]
// ============================================================================

// Quantos dias antes do vencimento o lote recebe o selo "Vence em breve"
const DIAS_ALERTA: number = 30;

// Limites do campo "Leito" (iguais aos do dispensacao.html)
const LEITO_MIN: number = 1;
const LEITO_MAX: number = 5;

// Setores aceitos: a chave é o value do <select>; o prefixo forma o leito (ex.: UTI-03)
const SETORES: Record<string, { nome: string; prefixo: string }> = {
  enfermaria: { nome: "Enfermaria", prefixo: "ENF" },
  uti: { nome: "UTI", prefixo: "UTI" },
};

// Converte o setor da prescrição ("UTI" / "Enfermaria") na chave do <select>
const CHAVE_DO_SETOR: Record<Setor, string> = {
  UTI: "uti",
  Enfermaria: "enfermaria",
};

// Situação possível de um lote (os nomes são as classes do CSS)
type Situacao = "ok" | "alerta" | "vencido";
const TEXTO_SITUACAO: Record<Situacao, string> = {
  ok: "Válido",
  alerta: "Vence em breve",
  vencido: "Vencido",
};

// Formato que o back-end envia (colunas da tabela "medicamentos")
interface MedicamentoAPI {
  id: number;
  nome: string;
  lote: string;
  validade: string; // "2027-11-20T00:00:00.000Z"
  preco: string | number; // NUMERIC do PostgreSQL chega como texto
  estoque: number;
}

// Modelo usado na tela
interface Medicamento {
  id: number;
  nome: string; // já sem "cápsula, ampola..."
  lote: string;
  validade: string;
  preco: number;
  estoque: number;
}

// Uma linha da prescrição (um medicamento escolhido)
interface ItemCarrinho {
  uid: number; // identificador da linha na tela
  medicamentoId: number;
  quantidade: number;
  prescrito: boolean; // true = veio da prescrição recebida (não pode ser removido)
}

// Linha já validada, usada no check-in e no envio
interface LinhaResumo {
  medicamento: Medicamento;
  quantidade: number;
  subtotal: number;
}

// Dados congelados para o check-in (já vinculados ao usuário logado)
interface ResumoCheckin {
  linhas: LinhaResumo[];
  leito: string;
  setor: string;
  paciente: string;
  total: number;
  usuario: UsuarioLogado;
}

// Registro salvo no histórico local para rastrear o responsável da dispensação
interface RegistroHistoricoDispensacao {
  id: string;
  registradoEm: string;
  prescricaoId: number | null;
  setor: string;
  leito: string;
  paciente: string;
  valor_total: number;
  usuario: UsuarioLogado;
  itens: Array<{
    medicamento_id: number;
    nome: string;
    lote: string;
    validade: string;
    quantidade: number;
    preco_unitario: number;
    subtotal: number;
  }>;
}

// ---------- Funções de apoio ----------

// Busca um elemento pelo id e avisa com clareza se ele não existir no HTML
function obter<T extends HTMLElement>(id: string): T {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no HTML.`);
  return elemento as T;
}

// "2027-05-31T00:00:00.000Z" -> "31/05/2027"
function formatarData(dataISO: string): string {
  const [ano, mes, dia] = dataISO.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

// 24.9 -> "R$ 24,90"
function formatarPreco(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Remove do nome a forma farmacêutica, o volume da embalagem e a via "IV"
// "Dipirona Sódica 500mg/mL Ampola 2mL" -> "Dipirona Sódica 500mg/mL"
function limparNome(nome: string): string {
  return nome
    .replace(/\s+(?:frasco-ampola|frasco|ampola|bolsa|seringa|c[aá]psula|comprimido)(?:\s+\d+(?:,\d+)?\s?ml)?(?=\s|$)/gi, "")
    .replace(/\s+IV(?=\s|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Remove acentos e maiúsculas (para a busca e para comparar nomes)
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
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

// Multiplica preço por quantidade em centavos (evita erros de ponto flutuante)
function calcularSubtotal(preco: number, quantidade: number): number {
  return (Math.round(preco * 100) * quantidade) / 100;
}

// Grava o registro da dispensação associado ao usuário logado no histórico local
function registrarNoHistorico(resumo: ResumoCheckin, prescricaoId: number | null): void {
  const novoRegistro: RegistroHistoricoDispensacao = {
    id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    registradoEm: new Date().toISOString(),
    prescricaoId,
    setor: resumo.setor,
    leito: resumo.leito,
    paciente: resumo.paciente,
    valor_total: resumo.total,
    usuario: resumo.usuario,
    itens: resumo.linhas.map((l) => ({
      medicamento_id: l.medicamento.id,
      nome: l.medicamento.nome,
      lote: l.medicamento.lote,
      validade: l.medicamento.validade,
      quantidade: l.quantidade,
      preco_unitario: l.medicamento.preco,
      subtotal: l.subtotal,
    })),
  };

  try {
    const bruto = window.localStorage.getItem(CHAVE_HISTORICO_DISPENSACOES);
    const listaAtual = bruto ? (JSON.parse(bruto) as RegistroHistoricoDispensacao[]) : [];
    const historico = Array.isArray(listaAtual) ? listaAtual : [];
    historico.unshift(novoRegistro);
    window.localStorage.setItem(CHAVE_HISTORICO_DISPENSACOES, JSON.stringify(historico));
  } catch (erro) {
    console.warn("Não foi possível salvar o registro no histórico local:", erro);
  }
}

// ---------- Referências aos elementos da tela ----------

// Tela 1: fila de prescrições recebidas
const telaPrescricoes = obter<HTMLElement>("tela-comandas");
const gradePrescricoes = obter<HTMLElement>("grade-comandas");
const contadorPrescricoes = obter<HTMLElement>("comandas-contador");
const avisoPrescricoesFila = obter<HTMLElement>("aviso-comandas");
const mensagemPrescricoes = obter<HTMLElement>("mensagem-comandas");

// Tela 2: dispensação
const telaDispensar = obter<HTMLElement>("tela-dispensar");
const campoBuscaVitrine = obter<HTMLInputElement>("busca-vitrine");
const avisoVitrine = obter<HTMLElement>("aviso-vitrine");
const grade = obter<HTMLElement>("grade-medicamentos");

const btnVoltarPrescricoes = obter<HTMLButtonElement>("btn-voltar-comandas");
const origemPrescricao = obter<HTMLElement>("prescricao-origem");
const campoSetor = obter<HTMLSelectElement>("setor");
const campoLeito = obter<HTMLInputElement>("leito");
const campoPaciente = obter<HTMLInputElement>("paciente");
const avisoPrescricao = obter<HTMLElement>("aviso-prescricao");
const listaCarrinho = obter<HTMLElement>("lista-carrinho");
const totalEl = obter<HTMLElement>("total");
const mensagem = obter<HTMLElement>("mensagem");
const btnFinalizar = obter<HTMLButtonElement>("btn-finalizar");
const btnLimpar = obter<HTMLButtonElement>("btn-limpar");

// Tela de check-in
const modal = obter<HTMLElement>("modal-checkin");
const checkinSetor = obter<HTMLElement>("checkin-setor");
const checkinLeito = obter<HTMLElement>("checkin-leito");
const checkinPaciente = obter<HTMLElement>("checkin-paciente");
const checkinItens = obter<HTMLElement>("checkin-itens");
const checkinTotal = obter<HTMLElement>("checkin-total");
const checkinErro = obter<HTMLElement>("checkin-erro");
const checkinVoltar = obter<HTMLButtonElement>("checkin-voltar");
const checkinConfirmar = obter<HTMLButtonElement>("checkin-confirmar");

// Campo de conferência do usuário responsável dentro do resumo do check-in
const resumoCheckinDl = modal.querySelector<HTMLDListElement>(".disp-resumo");
let checkinResponsavel: HTMLElement | null = null;
if (resumoCheckinDl) {
  const linhaResponsavel = document.createElement("div");
  const dt = document.createElement("dt");
  dt.textContent = "Responsável";
  const dd = document.createElement("dd");
  dd.id = "checkin-responsavel";
  linhaResponsavel.append(dt, dd);
  resumoCheckinDl.appendChild(linhaResponsavel);
  checkinResponsavel = dd;
}

// ---------- Estado da página ----------

// Medicamentos que podem ser dispensados (dentro da validade e com saldo)
let disponiveis: Medicamento[] = [];

// Prescrições recebidas e a que está aberta no momento
let prescricoes: Prescricao[] = [];
let prescricaoAtual: Prescricao | null = null;

// Itens da dispensação em montagem
let carrinho: ItemCarrinho[] = [];
let proximoUid: number = 1;

// Dados congelados para o check-in aberto no momento
let resumoAtual: ResumoCheckin | null = null;

// Evita enviar a mesma dispensação duas vezes
let enviando: boolean = false;

// Prescrição que veio destacada do Início (?prescricao=ID)
const idDestacado: number | null = Number(new URLSearchParams(window.location.search).get("prescricao")) || null;

// ---------- Mensagens ----------

let temporizadorMensagem: number = 0;

// Mostra uma mensagem de sucesso ou de erro por alguns segundos (nas duas telas)
function mostrarMensagem(texto: string, erro: boolean = false): void {
  window.clearTimeout(temporizadorMensagem);
  const classe = erro ? "mensagem erro" : "mensagem sucesso";
  mensagem.textContent = texto;
  mensagem.className = classe;
  mensagemPrescricoes.textContent = texto;
  mensagemPrescricoes.className = classe;
  temporizadorMensagem = window.setTimeout(
    () => {
      mensagem.textContent = "";
      mensagem.className = "mensagem";
      mensagemPrescricoes.textContent = "";
      mensagemPrescricoes.className = "mensagem";
    },
    erro ? 6000 : 5000,
  );
}

// ============================================================
// TELA 1 - PRESCRIÇÕES RECEBIDAS
// ============================================================

// Desenha as prescrições: a mais antiga primeiro (é a que espera há mais tempo)
function desenharPrescricoes(): void {
  gradePrescricoes.innerHTML = "";
  contadorPrescricoes.textContent = `${prescricoes.length} ${prescricoes.length === 1 ? "pendente" : "pendentes"}`;

  if (prescricoes.length === 0) {
    avisoPrescricoesFila.textContent = "Nenhuma prescrição pendente.";
    return;
  }
  avisoPrescricoesFila.textContent = "";

  const prescricoesOrdenadas = ordenarPorPrioridade(prescricoes);
  prescricoesOrdenadas.forEach((p, posicao) => {
    // O cartão inteiro é um botão: clicar abre a dispensação da prescrição
    const cartaoPrescricao = document.createElement("button");
    cartaoPrescricao.type = "button";
    cartaoPrescricao.className = `comanda comanda--${p.setor === "UTI" ? "uti" : "enfermaria"}`;
    if (p.id === idDestacado) cartaoPrescricao.classList.add("comanda--destaque");
    cartaoPrescricao.dataset.id = String(p.id);

    // Cabeçalho: número da prescrição, posição na fila e tempo de espera
    const cab = document.createElement("div");
    cab.className = "comanda__cab";
    const numero = document.createElement("strong");
    numero.textContent = `Prescrição nº ${String(p.id).padStart(3, "0")}`;
    const fila = document.createElement("span");
    fila.className = "comanda__fila";
    fila.textContent = `${posicao + 1}º da fila`;
    const tempo = document.createElement("time");
    tempo.className = "comanda__tempo";
    tempo.dateTime = p.recebidaEm.toISOString();
    tempo.textContent = tempoRelativo(p.recebidaEm);
    cab.append(numero, fila, tempo);

    // Setor e leito
    const local = document.createElement("div");
    local.className = "comanda__local";
    const setor = document.createElement("span");
    setor.className = "comanda__setor";
    setor.textContent = p.setor;
    const leito = document.createElement("strong");
    leito.textContent = `Leito ${String(p.leito).padStart(2, "0")}`;
    local.append(setor, leito);

    // Paciente
    const paciente = document.createElement("p");
    paciente.className = "comanda__paciente";
    paciente.append("Paciente: ");
    const nomePaciente = document.createElement("strong");
    nomePaciente.textContent = p.paciente;
    paciente.appendChild(nomePaciente);

    // Medicamentos prescritos
    const meds = document.createElement("ul");
    meds.className = "comanda__meds";
    p.medicamentos.forEach((nome) => {
      const li = document.createElement("li");
      li.textContent = nome;
      meds.appendChild(li);
    });

    const acao = document.createElement("span");
    acao.className = "comanda__acao";
    acao.textContent = "Clique para dispensar →";

    cartaoPrescricao.append(cab, local, paciente, meds, acao);
    cartaoPrescricao.addEventListener("click", () => void abrirDispensacao(p));
    gradePrescricoes.appendChild(cartaoPrescricao);
  });

  // Se o usuário veio de um card do Início, rola até a prescrição dele
  gradePrescricoes.querySelector(".comanda--destaque")?.scrollIntoView({ block: "center" });
}

// Busca as prescrições (exemplo ou API) e redesenha a fila
async function recarregarPrescricoes(): Promise<void> {
  try {
    prescricoes = await buscarPrescricoes();
  } catch (erro) {
    avisoPrescricoesFila.textContent = "Não foi possível carregar as prescrições.";
    console.error(erro);
    return;
  }
  // Não mexe na tela se o usuário já está dispensando uma prescrição
  if (!prescricaoAtual) desenharPrescricoes();
}

// ============================================================
// TELA 2 - DISPENSAÇÃO
// ============================================================

// ---------- 1) Medicamentos disponíveis (só dentro da validade) ----------

// Converte o item da API para o modelo da tela
function deAPI(m: MedicamentoAPI): Medicamento {
  return {
    id: m.id,
    nome: limparNome(m.nome),
    lote: m.lote,
    validade: m.validade,
    preco: Number(m.preco),
    estoque: m.estoque,
  };
}

// FILTRO: mantém só lotes NÃO vencidos e com saldo; ignora linhas repetidas (mesmo nome + lote + validade)
function filtrarDisponiveis(lista: MedicamentoAPI[]): Medicamento[] {
  const vistos = new Set<string>();
  return lista
    .slice()
    .sort((a, b) => a.id - b.id)
    .map(deAPI)
    .filter((m) => calcularSituacao(m.validade) !== "vencido" && m.estoque > 0)
    .filter((m) => {
      const chave = `${m.nome}|${m.lote}|${m.validade.slice(0, 10)}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Busca os medicamentos na API e atualiza a vitrine e a prescrição
async function carregarMedicamentos(): Promise<void> {
  avisoVitrine.textContent = "Carregando medicamentos... (o servidor pode levar alguns segundos para acordar)";
  try {
    const resposta = await fetch(API_MEDICAMENTOS);
    if (!resposta.ok) throw new Error(`Falha ao listar (status ${resposta.status}).`);
    const dados = (await resposta.json()) as MedicamentoAPI[];
    disponiveis = filtrarDisponiveis(dados);
    avisoVitrine.textContent = "";
    // Remove da prescrição qualquer item que deixou de estar disponível
    carrinho = carrinho.filter((item) => disponiveis.some((m) => m.id === item.medicamentoId));
    desenharVitrine();
    desenharCarrinho();
  } catch (erro) {
    avisoVitrine.textContent = "Não foi possível carregar os medicamentos. Verifique a conexão e recarregue a página.";
    console.error(erro);
  }
}

// Desenha os cartões da vitrine (respeitando o texto da busca)
function desenharVitrine(): void {
  grade.innerHTML = "";
  const termo = normalizar(campoBuscaVitrine.value.trim());
  const medicamentosFiltrados = termo
    ? disponiveis.filter((m) => normalizar(`${m.nome} ${m.lote}`).includes(termo))
    : disponiveis;

  if (medicamentosFiltrados.length === 0) {
    avisoVitrine.textContent = termo ? "Nenhum medicamento encontrado." : "Nenhum medicamento disponível no momento.";
    return;
  }
  avisoVitrine.textContent = "";

  medicamentosFiltrados.forEach((m) => {
    const situacao = calcularSituacao(m.validade);
    const cartao = document.createElement("article");
    cartao.className = "disp-card";

    const titulo = document.createElement("h3");
    titulo.className = "disp-card__nome";
    titulo.textContent = m.nome;

    const detalhes = document.createElement("p");
    detalhes.className = "disp-card__detalhe";
    detalhes.textContent = `Lote ${m.lote} · Val. ${formatarData(m.validade)}`;

    const selo = document.createElement("span");
    selo.className = `disp-selo disp-selo--${situacao}`;
    selo.textContent = TEXTO_SITUACAO[situacao];

    const estoque = document.createElement("p");
    estoque.className = "disp-card__detalhe";
    estoque.textContent = `Saldo: ${m.estoque}`;

    const preco = document.createElement("p");
    preco.className = "disp-card__preco";
    preco.textContent = formatarPreco(m.preco);

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "disp-btn disp-btn--prim disp-btn--cheio";
    botao.textContent = "Adicionar";
    botao.setAttribute("aria-label", `Adicionar ${m.nome} à prescrição`);
    botao.addEventListener("click", () => adicionarDaVitrine(m));

    cartao.append(titulo, detalhes, selo, estoque, preco, botao);
    grade.appendChild(cartao);
  });
}

campoBuscaVitrine.addEventListener("input", desenharVitrine);

// ---------- 2) Prescrição (carrinho) ----------

// Procura um medicamento disponível pelo id
function buscarDisponivel(id: number | null): Medicamento | undefined {
  return id === null ? undefined : disponiveis.find((m) => m.id === id);
}

// Soma de todos os subtotais da prescrição
function calcularTotal(): number {
  return carrinho.reduce((soma, item) => {
    const m = buscarDisponivel(item.medicamentoId);
    return m && item.quantidade > 0 ? soma + calcularSubtotal(m.preco, item.quantidade) : soma;
  }, 0);
}

// Atualiza o "Total" da prescrição
function atualizarTotal(): void {
  totalEl.textContent = formatarPreco(calcularTotal());
}

// Monta os itens do carrinho a partir dos medicamentos da prescrição recebida.
// Para cada nome prescrito procura o lote disponível com a validade MAIS PRÓXIMA (sai primeiro quem vence antes).
function montarItensPrescritos(): void {
  carrinho = [];
  if (!prescricaoAtual) return;

  prescricaoAtual.medicamentos.forEach((nomePrescrito) => {
    const chave = normalizar(nomePrescrito);
    const candidatosValidos = disponiveis
      .filter((m) => normalizar(m.nome) === chave)
      .sort((a, b) => a.validade.localeCompare(b.validade));
    const escolhido = candidatosValidos[0];
    // Sem lote disponível, ou nome repetido na prescrição: não cria linha (o aviso mostra o que faltou)
    if (!escolhido || carrinho.some((item) => item.medicamentoId === escolhido.id)) return;
    carrinho.push({ uid: proximoUid++, medicamentoId: escolhido.id, quantidade: 1, prescrito: true });
  });
}

// Nomes prescritos que NÃO estão na dispensação (sem estoque válido)
function nomesFaltantes(): string[] {
  if (!prescricaoAtual) return [];
  return prescricaoAtual.medicamentos.filter((nomePrescrito) => {
    const chave = normalizar(nomePrescrito);
    return !carrinho.some((item) => {
      const m = buscarDisponivel(item.medicamentoId);
      return item.prescrito && m !== undefined && normalizar(m.nome) === chave;
    });
  });
}

// Mostra, dentro da prescrição, o aviso do que está faltando
function atualizarAvisoPrescricao(): void {
  const faltantes = nomesFaltantes();
  avisoPrescricao.textContent =
    faltantes.length > 0 ? `Sem lote válido em estoque para: ${faltantes.join("; ")}. Não é possível finalizar sem eles.` : "";
}

// Vitrine: adiciona 1 unidade (ou soma 1 se já estiver na dispensação)
function adicionarDaVitrine(m: Medicamento): void {
  const existente = carrinho.find((item) => item.medicamentoId === m.id);
  if (existente) {
    if (existente.quantidade >= m.estoque) {
      mostrarMensagem(`Saldo máximo de ${m.nome}: ${m.estoque}.`, true);
      return;
    }
    existente.quantidade += 1;
  } else {
    carrinho.push({ uid: proximoUid++, medicamentoId: m.id, quantidade: 1, prescrito: false });
  }
  desenharCarrinho();
}

// Desenha a lista "Medicamentos Selecionados"
function desenharCarrinho(): void {
  listaCarrinho.innerHTML = "";
  atualizarAvisoPrescricao();

  // Nenhum medicamento escolhido ainda
  if (carrinho.length === 0) {
    const vazio = document.createElement("li");
    vazio.className = "vazio";
    vazio.textContent = 'Nenhum medicamento selecionado. Clique em "Adicionar" em um dos medicamentos disponíveis.';
    listaCarrinho.appendChild(vazio);
    atualizarTotal();
    return;
  }

  carrinho.forEach((item) => {
    const medicamento = buscarDisponivel(item.medicamentoId);
    if (!medicamento) return;

    const linha = document.createElement("li");
    linha.className = "disp-item";

    // --- Topo: nome, lote/validade e botão de remover ---
    const topo = document.createElement("div");
    topo.className = "disp-item__topo";

    const info = document.createElement("div");
    info.className = "disp-item__info";
    const nome = document.createElement("strong");
    nome.className = "disp-item__nome";
    nome.textContent = medicamento.nome;
    const lote = document.createElement("span");
    lote.className = "disp-item__lote";
    lote.textContent = `Lote ${medicamento.lote} · Val. ${formatarData(medicamento.validade)}`;
    info.append(nome, lote);

    // Selo "Prescrito": este item veio da prescrição recebida
    if (item.prescrito) {
      const tag = document.createElement("span");
      tag.className = "disp-item__tag";
      tag.textContent = "Prescrito";
      info.appendChild(tag);
    }
    topo.appendChild(info);

    // Itens prescritos são obrigatórios: só os itens extras têm o botão de remover
    if (!item.prescrito) {
      const remover = document.createElement("button");
      remover.type = "button";
      remover.className = "disp-item__remover";
      remover.textContent = "✕";
      remover.setAttribute("aria-label", `Remover ${medicamento.nome} da prescrição`);
      remover.addEventListener("click", () => {
        carrinho = carrinho.filter((outro) => outro.uid !== item.uid);
        desenharCarrinho();
      });
      topo.appendChild(remover);
    }
    linha.appendChild(topo);

    // --- Base: quantidade, preço unitário e subtotal ---
    const base = document.createElement("div");
    base.className = "disp-item__base";

    const rotuloQtd = document.createElement("label");
    rotuloQtd.className = "disp-item__qtd";
    rotuloQtd.append("Qtd. ");
    const campoQtd = document.createElement("input");
    campoQtd.type = "number";
    campoQtd.min = "1";
    campoQtd.max = String(medicamento.estoque);
    campoQtd.step = "1";
    campoQtd.value = String(item.quantidade);
    campoQtd.setAttribute("aria-label", `Quantidade de ${medicamento.nome}`);
    rotuloQtd.appendChild(campoQtd);

    const unitario = document.createElement("span");
    unitario.className = "disp-item__unitario";
    unitario.textContent = `× ${formatarPreco(medicamento.preco)}`;

    const subtotal = document.createElement("strong");
    subtotal.className = "disp-item__subtotal";
    const atualizarSubtotal = (): void => {
      subtotal.textContent = formatarPreco(item.quantidade > 0 ? calcularSubtotal(medicamento.preco, item.quantidade) : 0);
    };
    atualizarSubtotal();

    // Enquanto digita: recalcula subtotal e total sem redesenhar (o cursor não some)
    campoQtd.addEventListener("input", () => {
      const n = parseInt(campoQtd.value, 10);
      item.quantidade = Number.isFinite(n) && n > 0 ? n : 0;
      atualizarSubtotal();
      atualizarTotal();
    });
    // Ao sair do campo: corrige valores inválidos e respeita o saldo
    campoQtd.addEventListener("change", () => {
      let n = parseInt(campoQtd.value, 10);
      if (!Number.isFinite(n) || n < 1) n = 1;
      if (n > medicamento.estoque) {
        n = medicamento.estoque;
        mostrarMensagem(`Saldo máximo de ${medicamento.nome}: ${medicamento.estoque}.`, true);
      }
      item.quantidade = n;
      campoQtd.value = String(n);
      atualizarSubtotal();
      atualizarTotal();
    });

    base.append(rotuloQtd, unitario, subtotal);
    linha.appendChild(base);
    listaCarrinho.appendChild(linha);
  });

  atualizarTotal();
}

// ---------- Abrir e fechar a tela de dispensação ----------

// Abre a dispensação de uma prescrição: setor, leito, paciente e medicamentos vêm da prescrição
async function abrirDispensacao(p: Prescricao): Promise<void> {
  // Garante que a lista de medicamentos disponíveis já chegou (para achar os lotes prescritos)
  await carregamentoInicial;

  prescricaoAtual = p;
  campoSetor.value = CHAVE_DO_SETOR[p.setor];
  campoLeito.value = String(p.leito);
  campoPaciente.value = p.paciente;
  origemPrescricao.textContent = `Prescrição nº ${String(p.id).padStart(3, "0")} · recebida ${tempoRelativo(p.recebidaEm)}`;
  campoBuscaVitrine.value = "";

  montarItensPrescritos();

  telaPrescricoes.hidden = true;
  telaDispensar.hidden = false;
  window.scrollTo({ top: 0 });
  desenharVitrine();
  desenharCarrinho();
}

// Volta para a lista de prescrições (sem finalizar)
function fecharDispensacao(): void {
  prescricaoAtual = null;
  carrinho = [];
  campoSetor.value = "";
  campoLeito.value = "";
  campoPaciente.value = "";
  avisoPrescricao.textContent = "";
  desenharCarrinho();

  telaDispensar.hidden = true;
  telaPrescricoes.hidden = false;
  void recarregarPrescricoes();
}

btnVoltarPrescricoes.addEventListener("click", fecharDispensacao);

// "Restaurar": volta a dispensação ao que veio na prescrição (tira os itens extras e acerta as quantidades)
btnLimpar.addEventListener("click", () => {
  if (!prescricaoAtual) return;
  montarItensPrescritos();
  desenharCarrinho();
  mostrarMensagem("Dispensação restaurada conforme a prescrição.");
});

// ---------- 3) Validação e tela de check-in ----------

// Confere tudo antes de abrir o check-in. Devolve o resumo ou uma mensagem de erro.
function validarPrescricao(): { erro: string } | ResumoCheckin {
  const usuario = obterUsuarioLogado();
  if (!usuario) {
    return { erro: "Nenhum usuário logado encontrado. Faça login para finalizar a dispensação." };
  }

  if (!prescricaoAtual) return { erro: "Abra uma prescrição para dispensar." };

  const setor = SETORES[campoSetor.value];
  if (!setor) return { erro: "Setor inválido na prescrição." };

  const numeroLeito = Number(campoLeito.value);
  if (!Number.isInteger(numeroLeito) || numeroLeito < LEITO_MIN || numeroLeito > LEITO_MAX) {
    return { erro: `Informe um leito de ${LEITO_MIN} a ${LEITO_MAX}.` };
  }

  // Todos os medicamentos da prescrição são obrigatórios
  const faltantes = nomesFaltantes();
  if (faltantes.length > 0) {
    return { erro: `Medicamento prescrito sem lote válido em estoque: ${faltantes.join("; ")}.` };
  }

  if (carrinho.length === 0) return { erro: "Selecione ao menos um medicamento na lista de disponíveis." };

  const linhas: LinhaResumo[] = [];
  for (const item of carrinho) {
    const m = buscarDisponivel(item.medicamentoId);
    if (!m) return { erro: "Um dos medicamentos selecionados não está mais disponível. Restaure a dispensação e tente novamente." };
    // Trava final: medicamento vencido NUNCA pode ser dispensado
    if (calcularSituacao(m.validade) === "vencido") {
      return { erro: `${m.nome} (lote ${m.lote}) está vencido e não pode ser dispensado.` };
    }
    if (!Number.isInteger(item.quantidade) || item.quantidade < 1) {
      return { erro: `Informe a quantidade de ${m.nome}.` };
    }
    if (item.quantidade > m.estoque) {
      return { erro: `Saldo insuficiente de ${m.nome}: disponível ${m.estoque}.` };
    }
    linhas.push({ medicamento: m, quantidade: item.quantidade, subtotal: calcularSubtotal(m.preco, item.quantidade) });
  }

  const total = linhas.reduce((soma, l) => soma + l.subtotal, 0);
  const leito = `${setor.prefixo}-${String(numeroLeito).padStart(2, "0")}`;
  return { linhas, leito, setor: setor.nome, paciente: prescricaoAtual.paciente, total, usuario };
}

// Cria uma célula de texto para a tabela do check-in
function celula(texto: string, classe: string = ""): HTMLTableCellElement {
  const td = document.createElement("td");
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

// Clique em "Finalizar dispensação": valida e abre o check-in
btnFinalizar.addEventListener("click", () => {
  const resultado = validarPrescricao();
  if ("erro" in resultado) {
    mostrarMensagem(resultado.erro, true);
    return;
  }
  resumoAtual = resultado;

  checkinSetor.textContent = resultado.setor;
  checkinLeito.textContent = resultado.leito;
  checkinPaciente.textContent = resultado.paciente;
  if (checkinResponsavel) {
    checkinResponsavel.textContent = `${resultado.usuario.nome} (${resultado.usuario.matricula})`;
  }
  checkinItens.innerHTML = "";
  resultado.linhas.forEach((l) => {
    const tr = document.createElement("tr");
    tr.append(
      celula(l.medicamento.nome),
      celula(l.medicamento.lote),
      celula(formatarData(l.medicamento.validade)),
      celula(String(l.quantidade), "disp-num"),
      celula(formatarPreco(l.medicamento.preco), "disp-num"),
      celula(formatarPreco(l.subtotal), "disp-num"),
    );
    checkinItens.appendChild(tr);
  });
  checkinTotal.textContent = formatarPreco(resultado.total);
  checkinErro.textContent = "";
  modal.classList.add("aberto");
  checkinConfirmar.focus();
});

// Fecha o check-in sem finalizar (a dispensação continua como estava)
function fecharCheckin(): void {
  if (enviando) return;
  modal.classList.remove("aberto");
  resumoAtual = null;
}

checkinVoltar.addEventListener("click", fecharCheckin);
modal.addEventListener("click", (evento) => {
  // Clique no fundo escuro fecha; clique dentro da caixa não
  if (evento.target === modal) fecharCheckin();
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && modal.classList.contains("aberto")) fecharCheckin();
});

// ---------- 4) Confirmação: grava a dispensação (vai para o Histórico) ----------

checkinConfirmar.addEventListener("click", async () => {
  if (!resumoAtual || enviando) return;

  const usuarioAtual = obterUsuarioLogado() ?? resumoAtual.usuario;
  if (!usuarioAtual) {
    checkinErro.textContent = "Sessão inválida. Faça login novamente antes de confirmar a dispensação.";
    return;
  }

  enviando = true;
  checkinConfirmar.disabled = true;
  checkinVoltar.disabled = true;
  checkinConfirmar.textContent = "Registrando...";
  checkinErro.textContent = "";

  const { linhas, leito, setor, paciente, total } = resumoAtual;
  const prescricaoId = prescricaoAtual?.id ?? null;

  try {
    const resposta = await fetch(API_DISPENSACOES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        funcionario_id: usuarioAtual.funcionario_id,
        leito,
        setor,
        paciente,
        prescricao_id: prescricaoId,
        valor_total: total,
        usuario_nome: usuarioAtual.nome,
        usuario_matricula: usuarioAtual.matricula,
        usuario_email: usuarioAtual.email,
        responsavel: `${usuarioAtual.nome} (${usuarioAtual.matricula})`,
        usuario: usuarioAtual,
        itens: linhas.map((l) => ({
          medicamento_id: l.medicamento.id,
          quantidade: l.quantidade,
          preco_unitario: l.medicamento.preco,
        })),
      }),
    });

    if (!resposta.ok) {
      // Tenta mostrar a mensagem enviada pelo servidor, se existir
      let detalhe = "";
      try {
        const corpo = (await resposta.json()) as Record<string, unknown>;
        detalhe = String(corpo.erro ?? corpo.error ?? corpo.message ?? corpo.mensagem ?? "");
      } catch {
        // resposta sem JSON: segue com a mensagem padrão
      }
      throw new Error(detalhe || `Falha ao registrar (status ${resposta.status}).`);
    }

    // Registra no histórico local com os dados do usuário logado
    registrarNoHistorico({ ...resumoAtual, usuario: usuarioAtual }, prescricaoId);

    // Sucesso: a prescrição foi atendida, então sai da fila
    if (prescricaoAtual) await removerPrescricao(prescricaoAtual.id);

    // Fecha o check-in e volta para a lista de prescrições
    enviando = false;
    modal.classList.remove("aberto");
    resumoAtual = null;
    fecharDispensacao();
    mostrarMensagem(
      `Dispensação registrada para ${leito} por ${usuarioAtual.nome} (${usuarioAtual.matricula}). Ela já está no Histórico.`,
    );
    await carregarMedicamentos(); // atualiza os saldos
  } catch (erro) {
    checkinErro.textContent = erro instanceof Error ? erro.message : "Não foi possível registrar a dispensação.";
    console.error(erro);
  } finally {
    enviando = false;
    checkinConfirmar.disabled = false;
    checkinVoltar.disabled = false;
    checkinConfirmar.textContent = "Confirmar dispensação";
  }
});

// ---------- Início ----------

// Ao abrir a página: carrega os medicamentos válidos (necessários para achar os lotes prescritos)
// e mostra as prescrições recebidas
desenharCarrinho();
const carregamentoInicial: Promise<void> = carregarMedicamentos();
void recarregarPrescricoes();

// Atualiza o "há X min" e as novas prescrições a cada 30 segundos
window.setInterval(() => void recarregarPrescricoes(), 30000);
// Se outra aba (ex.: Início) criar uma prescrição nova, a fila acompanha na hora
window.addEventListener("storage", (evento) => {
  if (evento.key === CHAVE_PRESCRICOES) void recarregarPrescricoes();
});

// Torna este arquivo um módulo (cada página tem seu próprio escopo)
export {};