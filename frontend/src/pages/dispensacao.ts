// ============================================================
// dispensacao.ts - Página "Dispensação de Fármacos" (FarmaHosp)
// Fluxo:
//   1) Ao abrir, mostra as PRESCRIÇÕES a atender (a mais antiga primeiro). Se algum medicamento
//      não tiver estoque válido suficiente, o card fica amarelo com um ícone de alerta.
//   2) Ao clicar numa prescrição, abre a tela de dispensação com setor, leito, paciente e medicamentos
//      EXATAMENTE como vieram do back-end (nada pode ser alterado). A tela mostra uma PRÉVIA de quais lotes
//      o back-end vai usar (o lote que vence primeiro sai primeiro). Quem decide de verdade é o back-end.
//   3) Check-in -> associa ao usuário logado -> POST /dispensacoes { funcionario_id, prescricao_id }.
//      O back-end escolhe os lotes, baixa o estoque, grava o histórico (com o funcionário que deu o aceite)
//      e atualiza o status da prescrição.
//   4) Depois do registro, a página avisa o Histórico (outras abas abertas) para recarregar.
//   5) Com a dispensação aberta, a página confere o estoque sozinha de tempos em tempos. Quando o
//      medicamento que faltava é reposto, a prévia é refeita, o aviso de falta some e a prescrição é liberada.
// ============================================================

// As prescrições vêm do módulo compartilhado (o mesmo usado pela página Início)
import {
  buscarPrescricoes,
  chaveDoBackend,
  classeDoSetor,
  ordenarPorPrioridade,
  tempoRelativo,
  type ItemPrescricao,
  type Prescricao,
} from "./prescricoes.js";

// A chave da sessão vem do config central (a mesma usada pelo login, pelo Meu Login e pelo Histórico).
import { CHAVE_SESSAO } from "./config.js";

// Endereços da API (back-end)
const API_BASE: string = "https://farmahosp-bh74.onrender.com";
const API_MEDICAMENTOS: string = `${API_BASE}/medicamentos`;
const API_DISPENSACOES: string = `${API_BASE}/dispensacoes`;

// Chave usada só como "sinal" para o Histórico (outra aba) recarregar depois de uma dispensação
const CHAVE_SINAL_HISTORICO: string = "farmahosp_historico_sinal";

// De quanto em quanto tempo a página confere o estoque (reposição de medicamentos)
const INTERVALO_ESTOQUE_MS: number = 15000;

// Sinal opcional que outras páginas (ex.: Catálogo) podem gravar no localStorage ao repor estoque,
// para esta página atualizar na hora, sem esperar o próximo ciclo
const CHAVE_SINAL_ESTOQUE: string = "farmahosp_estoque_sinal";

// Usuário logado (guardado pelo login: resposta do back-end POST /funcionarios/login)
interface UsuarioLogado {
  funcionario_id: number;
  nome: string;
  matricula: string;
}

// Lê o usuário da sessão gravada pelo login (CHAVE_SESSAO, normalmente no sessionStorage).
// Aceita o formato do login do back-end ({ funcionario: { id, nome, matricula } })
// e também o formato direto ({ funcionario_id | id, nome, matricula }).
function obterUsuarioLogado(): UsuarioLogado | null {
  let bruto: string | null = null;
  try {
    bruto = window.sessionStorage.getItem(CHAVE_SESSAO) ?? window.localStorage.getItem(CHAVE_SESSAO);
  } catch {
    return null;
  }
  if (!bruto) return null;

  try {
    const lido = JSON.parse(bruto) as Record<string, unknown>;
    const dados = (typeof lido.funcionario === "object" && lido.funcionario !== null ? lido.funcionario : lido) as Record<string, unknown>;
    const funcionarioId = Number(dados.funcionario_id ?? dados.id);
    const nome = String(dados.nome ?? "").trim();
    const matricula = String(dados.matricula ?? "").trim();
    if (!Number.isInteger(funcionarioId) || funcionarioId <= 0 || !nome || !matricula) return null;
    return { funcionario_id: funcionarioId, nome, matricula };
  } catch {
    return null;
  }
}

// Avisa outras abas (ex.: Histórico aberto) que existe uma nova dispensação.
// O historico.ts escuta o evento "storage" e recarrega a lista sozinho.
function avisarHistorico(): void {
  try {
    window.localStorage.setItem(CHAVE_SINAL_HISTORICO, String(Date.now()));
  } catch {
    // Se o armazenamento estiver bloqueado, o Histórico ainda recarrega ao abrir ou ao voltar para a aba
  }
}

// Quantos dias antes do vencimento o lote recebe o selo "Vence em breve"
const DIAS_ALERTA: number = 30;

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
  nomeBruto: string; // nome como está no back-end (é por ele que o back-end acha os lotes)
}

// Por que parte de um item NÃO poderá ser dispensada agora:
//   "estoque"  -> não há saldo suficiente (sem lote ou saldo zerado/curto)
//   "validade" -> há saldo físico, mas só em lotes VENCIDOS (bloqueados pela validade)
//   "ambos"    -> falta saldo e ainda há unidades vencidas que não cobrem o que falta
type MotivoFalta = "estoque" | "validade" | "ambos";

// O que o back-end vai fazer com UM item da prescrição (prévia)
interface ItemPlano {
  item: ItemPrescricao;
  retiradas: { medicamento: Medicamento; quantidade: number }[]; // lotes que serão usados, na ordem
  faltando: number; // quanto NÃO poderá ser dispensado agora (sem estoque válido suficiente)
  motivo: MotivoFalta | null; // por que falta (null quando o item é totalmente atendido)
  lotesVencidos: Medicamento[]; // lotes vencidos, com saldo, do mesmo medicamento
  unidadesVencidas: number; // soma do saldo desses lotes vencidos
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
  medico: string; // ALTERAÇÃO (médico/CRM)
  crm: string; // ALTERAÇÃO (médico/CRM)
  total: number;
  usuario: UsuarioLogado;
  prescricaoId: number;
  temFalta: boolean;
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

// ALTERAÇÃO (data/hora pt-BR): transforma um Date em "09/12/2026 às 14:30".
// Usa o fuso de Brasília, então o horário sai certo mesmo que o back-end envie em UTC.
function formatarDataHora(data: Date): string {
  // Se a data for inválida, não mostra "Invalid Date" na tela
  if (Number.isNaN(data.getTime())) return "data indisponível";

  const fuso = "America/Sao_Paulo";
  const dia = data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: fuso,
  });
  const hora = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  });
  return `${dia} às ${hora}`;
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

// ---------- Referências aos elementos da tela ----------

// Tela 1: fila de prescrições recebidas
const telaPrescricoes = obter<HTMLElement>("tela-prescricoes");
const gradePrescricoes = obter<HTMLElement>("grade-prescricoes");
const contadorPrescricoes = obter<HTMLElement>("prescricoes-contador");
const avisoPrescricoesFila = obter<HTMLElement>("aviso-prescricoes");
const mensagemPrescricoes = obter<HTMLElement>("mensagem-prescricoes");

// Tela 2: dispensação
const telaDispensar = obter<HTMLElement>("tela-dispensar");
const campoBuscaVitrine = obter<HTMLInputElement>("busca-vitrine");
const avisoVitrine = obter<HTMLElement>("aviso-vitrine");
const grade = obter<HTMLElement>("grade-medicamentos");

const btnVoltarPrescricoes = obter<HTMLButtonElement>("btn-voltar-prescricoes");
const origemPrescricao = obter<HTMLElement>("prescricao-origem");
// O Setor é um campo de texto somente leitura (igual a Leito e Paciente)
const campoSetor = obter<HTMLInputElement>("setor");
const campoLeito = obter<HTMLInputElement>("leito");
const campoPaciente = obter<HTMLInputElement>("paciente");
// ALTERAÇÃO (médico/CRM): campos somente leitura do médico e do CRM
const campoMedico = obter<HTMLInputElement>("medico");
const campoCrm = obter<HTMLInputElement>("crm");
const avisoPrescricao = obter<HTMLElement>("aviso-prescricao");
const listaCarrinho = obter<HTMLElement>("lista-carrinho");
const totalEl = obter<HTMLElement>("total");
const mensagem = obter<HTMLElement>("mensagem");
const btnFinalizar = obter<HTMLButtonElement>("btn-finalizar");

// Tela de check-in
const modal = obter<HTMLElement>("modal-checkin");
const checkinSetor = obter<HTMLElement>("checkin-setor");
const checkinLeito = obter<HTMLElement>("checkin-leito");
const checkinPaciente = obter<HTMLElement>("checkin-paciente");
// ALTERAÇÃO (médico/CRM): médico e CRM no check-in
const checkinMedico = obter<HTMLElement>("checkin-medico");
const checkinCrm = obter<HTMLElement>("checkin-crm");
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

// Aviso de DISPENSAÇÃO PARCIAL dentro do check-in (criado por código, igual ao campo "Responsável").
// Fica escondido e só aparece quando a dispensação é parcial.
const checkinAvisoParcial = document.createElement("div");
checkinAvisoParcial.hidden = true;
checkinAvisoParcial.setAttribute("role", "alert");
checkinAvisoParcial.style.cssText =
  "margin:12px 0;padding:10px 12px;border:1px solid #f0c36d;border-radius:8px;background:#fff6dc;color:#7a4b00;font-size:0.9rem;line-height:1.4;";
checkinErro.before(checkinAvisoParcial);

// Preenche (ou esconde) o aviso do check-in com o que ficará pendente
function preencherAvisoParcial(faltas: string[]): void {
  checkinAvisoParcial.replaceChildren();
  if (faltas.length === 0) {
    checkinAvisoParcial.hidden = true;
    return;
  }

  const titulo = document.createElement("strong");
  titulo.textContent = "⚠ Dispensação PARCIAL";

  const texto = document.createElement("p");
  texto.style.margin = "4px 0";
  texto.textContent = "Só parte da prescrição será dispensada agora. O restante continua pendente:";

  const lista = document.createElement("ul");
  lista.style.cssText = "margin:4px 0 0;padding-left:18px;";
  faltas.forEach((falta) => {
    const li = document.createElement("li");
    li.textContent = falta;
    lista.appendChild(li);
  });

  checkinAvisoParcial.append(titulo, texto, lista);
  checkinAvisoParcial.hidden = false;
}

// ---------- Estado da página ----------

// Medicamentos que podem ser dispensados (dentro da validade e com saldo)
let disponiveis: Medicamento[] = [];

// TODOS os lotes do back-end (inclusive vencidos e sem saldo): usados só para explicar POR QUE falta estoque
let todosLotes: Medicamento[] = [];

// Vira true quando a lista de medicamentos chegou da API.
// Enquanto for false, os cards não mostram alerta (senão todos pareceriam "em falta" durante o carregamento)
let medicamentosCarregados: boolean = false;

// Prescrições recebidas e a que está aberta no momento
let prescricoes: Prescricao[] = [];
let prescricaoAtual: Prescricao | null = null;

// Prévia da dispensação (sempre os itens da prescrição aberta)
let plano: ItemPlano[] = [];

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

// Devolve os itens da prescrição que NÃO terão estoque válido suficiente (sem lote, só vencidos ou saldo curto).
// Usa a mesma regra do back-end (planejarItens).
function itensComFalta(p: Prescricao): ItemPlano[] {
  return planejarItens(p).filter((i) => i.faltando > 0);
}

// Cria o ícone de alerta (⚠) do canto superior direito do card
function criarIconeAlerta(texto: string): HTMLElement {
  const icone = document.createElement("span");
  icone.className = "prescricao__alerta";
  icone.title = texto; // aparece ao passar o mouse
  icone.setAttribute("role", "img");
  icone.setAttribute("aria-label", texto);
  // Triângulo com exclamação (SVG fixo, sem dados do usuário)
  icone.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 4 3 20h18L12 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />' +
    '<path d="M12 10v4M12 17v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />' +
    "</svg>";
  return icone;
}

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
    cartaoPrescricao.className = `prescricao prescricao--${classeDoSetor(p.setor)}`;
    if (p.id === idDestacado) cartaoPrescricao.classList.add("prescricao--destaque");
    cartaoPrescricao.dataset.id = String(p.id);

    // Cabeçalho: número da prescrição, posição na fila e data/hora de recebimento
    const cab = document.createElement("div");
    cab.className = "prescricao__cab";
    const numero = document.createElement("strong");
    numero.textContent = `Prescrição nº ${String(p.id).padStart(3, "0")}`;
    const fila = document.createElement("span");
    fila.className = "prescricao__fila";
    fila.textContent = `${posicao + 1}º da fila`;
    const tempo = document.createElement("time");
    tempo.className = "prescricao__tempo";
    tempo.dateTime = p.recebidaEm.toISOString();
    // ALTERAÇÃO (data/hora pt-BR): mostra a data e a hora em pt-BR, com o tempo de espera entre parênteses
    // Ex.: "09/12/2026 às 14:30 (há 5 min)"
    tempo.textContent = `${formatarDataHora(p.recebidaEm)} (${tempoRelativo(p.recebidaEm)})`;
    cab.append(numero, fila, tempo);

    // Setor e leito
    const local = document.createElement("div");
    local.className = "prescricao__local";
    const setor = document.createElement("span");
    setor.className = "prescricao__setor";
    setor.textContent = p.setorNome;
    const leito = document.createElement("strong");
    leito.textContent = `Leito ${String(p.leito).padStart(2, "0")}`;
    local.append(setor, leito);

    // Paciente
    const paciente = document.createElement("p");
    paciente.className = "prescricao__paciente";
    paciente.append("Paciente: ");
    const nomePaciente = document.createElement("strong");
    nomePaciente.textContent = p.paciente;
    paciente.appendChild(nomePaciente);

    // ALTERAÇÃO (médico/CRM): médico e CRM no card da prescrição (mesma classe do paciente = mesmo visual)
    const medico = document.createElement("p");
    medico.className = "prescricao__paciente prescricao__medico";
    medico.append("Médico: ");
    const nomeMedico = document.createElement("strong");
    nomeMedico.textContent = p.medico;
    medico.append(nomeMedico, ` · ${p.crm}`);

    // Medicamentos prescritos
    const meds = document.createElement("ul");
    meds.className = "prescricao__meds";
    p.itens
      .filter((i) => i.restante > 0)
      .forEach((i) => {
        const li = document.createElement("li");
        li.textContent = `${i.nome} — ${i.restante} un.`;
        meds.appendChild(li);
      });

    const acao = document.createElement("span");
    acao.className = "prescricao__acao";
    acao.textContent = "Clique para dispensar →";

    cartaoPrescricao.append(cab, local, paciente, medico, meds, acao); // ALTERAÇÃO (médico/CRM)

    // Se algum medicamento não tem estoque válido suficiente, o card fica amarelo e ganha o ícone de alerta
    const faltas = medicamentosCarregados ? itensComFalta(p) : [];
    if (faltas.length > 0) {
      cartaoPrescricao.classList.add("prescricao--alerta");
      cartaoPrescricao.appendChild(criarIconeAlerta(faltas.map(textoFalta).join("; ")));
    }

    cartaoPrescricao.addEventListener("click", () => void abrirDispensacao(p));
    gradePrescricoes.appendChild(cartaoPrescricao);
  });

  // Se o usuário veio de um card do Início, rola até a prescrição dele
  gradePrescricoes.querySelector(".prescricao--destaque")?.scrollIntoView({ block: "center" });
}

// Busca as prescrições no back-end e redesenha a fila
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
    nomeBruto: m.nome,
  };
}

// FILTRO (mesma regra do back-end): só lotes com saldo e dentro da validade (vencimento hoje ou depois)
function filtrarDisponiveis(lista: MedicamentoAPI[]): Medicamento[] {
  return lista
    .slice()
    .sort((a, b) => a.id - b.id)
    .map(deAPI)
    .filter((m) => calcularSituacao(m.validade) !== "vencido" && m.estoque > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Soma do que NÃO poderá ser dispensado agora na prévia atual
function somaFaltas(): number {
  return plano.reduce((soma, p) => soma + p.faltando, 0);
}

// Compara a falta de antes com a de agora e avisa o usuário quando o estoque mudou
function avisarMudancaEstoque(p: Prescricao, faltaAntes: number, faltaDepois: number): void {
  const numero = String(p.id).padStart(3, "0");
  if (faltaAntes > 0 && faltaDepois === 0) {
    mostrarMensagem(`Estoque reposto: a prescrição nº ${numero} foi liberada e já pode ser dispensada por completo.`);
  } else if (faltaAntes > 0 && faltaDepois < faltaAntes) {
    mostrarMensagem(`Estoque atualizado: parte da prescrição nº ${numero} foi liberada. Confira a prévia.`);
  } else if (faltaDepois > faltaAntes) {
    mostrarMensagem(`O estoque mudou: há itens da prescrição nº ${numero} sem estoque válido. Confira a prévia.`, true);
  }
}

// Busca os medicamentos na API e atualiza a vitrine, a prévia e os alertas da fila
// "silencioso" = atualização automática (sem a mensagem "Carregando..." e sem apagar a tela se falhar)
async function carregarMedicamentos(silencioso: boolean = false): Promise<void> {
  if (!silencioso) {
    avisoVitrine.textContent = "Carregando medicamentos... (o servidor pode levar alguns segundos para acordar)";
  }
  try {
    const resposta = await fetch(API_MEDICAMENTOS);
    if (!resposta.ok) throw new Error(`Falha ao listar (status ${resposta.status}).`);
    const dados = (await resposta.json()) as MedicamentoAPI[];
    const faltaAntes = prescricaoAtual ? somaFaltas() : 0;
    todosLotes = dados.map(deAPI);
    disponiveis = filtrarDisponiveis(dados);
    medicamentosCarregados = true; // agora os alertas da fila já podem ser calculados
    avisoVitrine.textContent = "";
    // Se há uma prescrição aberta, refaz a prévia com o estoque atual e avisa se a falta mudou
    if (prescricaoAtual) {
      plano = planejarItens(prescricaoAtual);
      avisarMudancaEstoque(prescricaoAtual, faltaAntes, somaFaltas());
    }
    desenharVitrine();
    desenharCarrinho();
    // Redesenha a fila (se ela estiver na tela) para mostrar/atualizar os cards amarelos
    if (!prescricaoAtual) desenharPrescricoes();
  } catch (erro) {
    // Na atualização automática, mantém o que já está na tela e tenta de novo no próximo ciclo
    if (!silencioso) {
      avisoVitrine.textContent = "Não foi possível carregar os medicamentos. Verifique a conexão e recarregue a página.";
    }
    console.error(erro);
  }
}

// Desenha os cartões da vitrine (respeitando o texto da busca).
// Os cartões são só informativos: não têm botão "Adicionar".
function desenharVitrine(): void {
  // Com a atualização automática, guarda a rolagem para a lista não "pular" para o topo
  const rolagem = grade.scrollTop;
  const rolagemPai = grade.parentElement?.scrollTop ?? 0;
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

    cartao.append(titulo, detalhes, selo, estoque, preco);
    grade.appendChild(cartao);
  });

  // Devolve a rolagem de antes
  grade.scrollTop = rolagem;
  if (grade.parentElement) grade.parentElement.scrollTop = rolagemPai;
}

campoBuscaVitrine.addEventListener("input", desenharVitrine);

// ---------- 2) Prévia da dispensação ----------

// Simula o que o back-end vai fazer (dispensacao.repository): para cada item que ainda falta dispensar,
// pega os lotes com o MESMO nome, com saldo e dentro da validade, do que vence primeiro para o que vence depois
// (empate: menor id), e retira o que for preciso. O saldo de um lote é compartilhado entre os itens.
// Se o estoque não cobrir tudo, o back-end dispensa só o que existe (dispensação parcial).
function planejarItens(p: Prescricao): ItemPlano[] {
  const saldo = new Map<number, number>();
  return p.itens
    .filter((item) => item.restante > 0)
    .map((item) => {
      const chave = chaveDoBackend(item.nomeBruto);
      const lotes = disponiveis
        .filter((m) => chaveDoBackend(m.nomeBruto) === chave)
        .sort((a, b) => a.validade.slice(0, 10).localeCompare(b.validade.slice(0, 10)) || a.id - b.id);

      let falta = item.restante;
      const retiradas: ItemPlano["retiradas"] = [];
      for (const lote of lotes) {
        if (falta <= 0) break;
        const atual = saldo.get(lote.id) ?? lote.estoque;
        if (atual <= 0) continue;
        const quantidade = Math.min(atual, falta);
        retiradas.push({ medicamento: lote, quantidade });
        saldo.set(lote.id, atual - quantidade);
        falta -= quantidade;
      }
      return { item, retiradas, faltando: falta, ...diagnosticarFalta(item, falta) };
    });
}

// Explica POR QUE falta (ou não): olha todos os lotes do medicamento, inclusive os vencidos.
// - sem unidades vencidas        -> "estoque"  (falta saldo de verdade)
// - vencidas cobrem o que falta  -> "validade" (o saldo existe, mas está bloqueado por vencimento)
// - vencidas cobrem só parte     -> "ambos"
function diagnosticarFalta(
  item: ItemPrescricao,
  falta: number,
): Pick<ItemPlano, "motivo" | "lotesVencidos" | "unidadesVencidas"> {
  if (falta <= 0) return { motivo: null, lotesVencidos: [], unidadesVencidas: 0 };

  const chave = chaveDoBackend(item.nomeBruto);
  const lotesVencidos = todosLotes
    .filter((m) => chaveDoBackend(m.nomeBruto) === chave && m.estoque > 0 && calcularSituacao(m.validade) === "vencido")
    .sort((a, b) => a.validade.slice(0, 10).localeCompare(b.validade.slice(0, 10)) || a.id - b.id);
  const unidadesVencidas = lotesVencidos.reduce((soma, m) => soma + m.estoque, 0);

  let motivo: MotivoFalta;
  if (unidadesVencidas === 0) motivo = "estoque";
  else if (unidadesVencidas >= falta) motivo = "validade";
  else motivo = "ambos";

  return { motivo, lotesVencidos, unidadesVencidas };
}

// Frase única para um item com falta (usada no ícone do card, no aviso e na lista da dispensação)
// "Paracetamol 500mg: sem estoque (faltam 10 un.)"
// "Amoxicilina 500mg: bloqueado por validade — lote LOT-01 vencido em 31/10/2026, 20 un. (faltam 15 un.)"
function textoFalta(p: ItemPlano): string {
  const nome = p.item.nome;
  const vencidos = p.lotesVencidos
    .map((m) => `lote ${m.lote} vencido em ${formatarData(m.validade)}, ${m.estoque} un.`)
    .join("; ");
  const tinhaRetirada = p.retiradas.length > 0;

  switch (p.motivo) {
    case "validade":
      return `${nome}: bloqueado por validade — ${vencidos} (faltam ${p.faltando} un.)`;
    case "ambos":
      return `${nome}: estoque insuficiente e ${p.unidadesVencidas} un. bloqueadas por validade — ${vencidos} (faltam ${p.faltando} un.)`;
    default:
      return tinhaRetirada
        ? `${nome}: estoque insuficiente (faltam ${p.faltando} un.)`
        : `${nome}: sem estoque (faltam ${p.faltando} un.)`;
  }
}

// Soma de todos os subtotais da prévia
function calcularTotal(): number {
  return plano.reduce(
    (soma, p) => p.retiradas.reduce((s2, r) => s2 + calcularSubtotal(r.medicamento.preco, r.quantidade), soma),
    0,
  );
}

// Atualiza o "Total" da dispensação
function atualizarTotal(): void {
  totalEl.textContent = formatarPreco(calcularTotal());
}

// É dispensação PARCIAL quando algum item pode sair agora E algum item não tem estoque válido suficiente
// (mesma regra do back-end: dispensa o que existe e o restante continua pendente)
function ehDispensacaoParcial(): boolean {
  return plano.some((p) => p.retiradas.length > 0) && plano.some((p) => p.faltando > 0);
}

// "Finalizar dispensação" vira "Finalizar Dispensação Parcial" quando for o caso
function atualizarBotaoFinalizar(): void {
  btnFinalizar.textContent = ehDispensacaoParcial() ? "Finalizar Dispensação Parcial" : "Finalizar dispensação";
}

// Mostra, dentro da prescrição, o aviso do que não será dispensado por falta de estoque
function atualizarAvisoPrescricao(): void {
  const faltantes = plano.filter((p) => p.faltando > 0).map(textoFalta);
  avisoPrescricao.replaceChildren();
  if (faltantes.length === 0) return;

  const algumaRetirada = plano.some((p) => p.retiradas.length > 0);
  const titulo = algumaRetirada
    ? "Dispensação PARCIAL, o restante continua pendente:"
    : "Não há o que dispensar agora:";

  // Título, uma linha em branco e depois um item por linha (";" no fim de cada um, "." no último)
  avisoPrescricao.append(titulo, document.createElement("br"), document.createElement("br"));
  faltantes.forEach((texto, indice) => {
    const ultimo = indice === faltantes.length - 1;
    avisoPrescricao.append(`${texto}${ultimo ? "." : ";"}`);
    if (!ultimo) avisoPrescricao.appendChild(document.createElement("br"));
  });
}

// Desenha a lista "Medicamentos Selecionados" (prévia dos lotes que serão usados).
// As quantidades vêm da prescrição: não dá para alterar, remover nem adicionar medicamentos.
function desenharCarrinho(): void {
  listaCarrinho.innerHTML = "";
  atualizarAvisoPrescricao();
  atualizarBotaoFinalizar(); // segue a prévia (inclusive quando o estoque é reposto e deixa de ser parcial)

  if (plano.length === 0) {
    const vazio = document.createElement("li");
    vazio.className = "vazio";
    vazio.textContent = prescricaoAtual
      ? "Esta prescrição não tem mais nada a dispensar."
      : "Abra uma prescrição para ver os medicamentos.";
    listaCarrinho.appendChild(vazio);
    atualizarTotal();
    return;
  }

  plano.forEach((itemPlano) => {
    const { item, retiradas, faltando } = itemPlano;
    // Resumo do que foi prescrito para este item
    const detalheItem = item.dispensada > 0 ? ` · já dispensado ${item.dispensada} de ${item.quantidade}` : "";
    const rotuloItem = `Prescrito: ${item.restante} un.${detalheItem}`;

    retiradas.forEach(({ medicamento, quantidade }) => {
      const linha = document.createElement("li");
      linha.className = "disp-item";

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
      const tag = document.createElement("span");
      tag.className = "disp-item__tag";
      tag.textContent = rotuloItem;
      info.append(nome, lote, tag);
      topo.appendChild(info);
      linha.appendChild(topo);

      const base = document.createElement("div");
      base.className = "disp-item__base";
      const rotuloQtd = document.createElement("span");
      rotuloQtd.className = "disp-item__qtd";
      rotuloQtd.append("Qtd. ");
      const qtd = document.createElement("strong");
      qtd.textContent = String(quantidade);
      rotuloQtd.appendChild(qtd);
      const unitario = document.createElement("span");
      unitario.className = "disp-item__unitario";
      unitario.textContent = `× ${formatarPreco(medicamento.preco)}`;
      const subtotal = document.createElement("strong");
      subtotal.className = "disp-item__subtotal";
      subtotal.textContent = formatarPreco(calcularSubtotal(medicamento.preco, quantidade));
      base.append(rotuloQtd, unitario, subtotal);
      linha.appendChild(base);
      listaCarrinho.appendChild(linha);
    });

    // Parte do item que não será atendida agora
    if (faltando > 0) {
      const aviso = document.createElement("li");
      aviso.className = "vazio";
      aviso.textContent = `${textoFalta(itemPlano)}.`;
      listaCarrinho.appendChild(aviso);
    }
  });

  atualizarTotal();
}

// ---------- Abrir e fechar a tela de dispensação ----------

// Abre a dispensação de uma prescrição: setor, leito, paciente e medicamentos vêm da prescrição
async function abrirDispensacao(p: Prescricao): Promise<void> {
  // Garante que a lista de medicamentos disponíveis já chegou (para achar os lotes prescritos)
  await carregamentoInicial;

  prescricaoAtual = p;
  campoSetor.value = p.setorNome; // mostra o setor como o back-end informou (ex.: "UTI Adulto")
  campoLeito.value = String(p.leito);
  campoPaciente.value = p.paciente;
  campoMedico.value = p.medico; // ALTERAÇÃO (médico/CRM)
  campoCrm.value = p.crm; // ALTERAÇÃO (médico/CRM)
  // ALTERAÇÃO (data/hora pt-BR): "recebida em 09/12/2026 às 14:30 (há 5 min)"
  origemPrescricao.textContent = `Prescrição nº ${String(p.id).padStart(3, "0")} · recebida em ${formatarDataHora(p.recebidaEm)} (${tempoRelativo(p.recebidaEm)})${p.status === "PARCIALMENTE_DISPENSADA" ? " · parcialmente dispensada" : ""}`;
  campoBuscaVitrine.value = "";

  plano = planejarItens(p);

  telaPrescricoes.hidden = true;
  telaDispensar.hidden = false;
  window.scrollTo({ top: 0 });
  desenharVitrine();
  desenharCarrinho();
}

// Volta para a lista de prescrições (sem finalizar)
function fecharDispensacao(): void {
  prescricaoAtual = null;
  plano = [];
  campoSetor.value = "";
  campoLeito.value = "";
  campoPaciente.value = "";
  campoMedico.value = ""; // ALTERAÇÃO (médico/CRM)
  campoCrm.value = ""; // ALTERAÇÃO (médico/CRM)
  avisoPrescricao.textContent = "";
  desenharCarrinho();

  telaDispensar.hidden = true;
  telaPrescricoes.hidden = false;
  void recarregarPrescricoes();
}

btnVoltarPrescricoes.addEventListener("click", fecharDispensacao);

// ---------- 3) Validação e tela de check-in ----------

// Confere tudo antes de abrir o check-in. Devolve o resumo ou uma mensagem de erro.
function validarPrescricao(): { erro: string } | ResumoCheckin {
  const usuario = obterUsuarioLogado();
  if (!usuario) {
    return { erro: "Nenhum usuário logado encontrado. Faça login para finalizar a dispensação." };
  }

  if (!prescricaoAtual) return { erro: "Abra uma prescrição para dispensar." };

  // O back-end dispensa o que houver em estoque; só não há o que fazer se nenhum item tem lote válido
  const linhas: LinhaResumo[] = plano.flatMap((p) =>
    p.retiradas.map((r) => ({
      medicamento: r.medicamento,
      quantidade: r.quantidade,
      subtotal: calcularSubtotal(r.medicamento.preco, r.quantidade),
    })),
  );
  if (linhas.length === 0) {
    const motivos = plano.filter((p) => p.faltando > 0).map(textoFalta).join("; ");
    return { erro: `Não há o que dispensar agora. ${motivos}.` };
  }

  const total = linhas.reduce((soma, l) => soma + l.subtotal, 0);
  return {
    linhas,
    leito: `Leito ${String(prescricaoAtual.leito).padStart(2, "0")}`,
    setor: prescricaoAtual.setorNome,
    paciente: prescricaoAtual.paciente,
    medico: prescricaoAtual.medico, // ALTERAÇÃO (médico/CRM)
    crm: prescricaoAtual.crm, // ALTERAÇÃO (médico/CRM)
    total,
    usuario,
    prescricaoId: prescricaoAtual.id,
    temFalta: plano.some((p) => p.faltando > 0),
  };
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
  checkinMedico.textContent = resultado.medico; // ALTERAÇÃO (médico/CRM)
  checkinCrm.textContent = resultado.crm; // ALTERAÇÃO (médico/CRM)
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

  // Dispensação parcial -> aviso no check-in e botão de confirmação com o texto "parcial"
  preencherAvisoParcial(resultado.temFalta ? plano.filter((p) => p.faltando > 0).map(textoFalta) : []);
  checkinConfirmar.textContent = resultado.temFalta ? "Confirmar dispensação parcial" : "Confirmar dispensação";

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

// ---------- 4) Confirmação: registra a dispensação no back-end (vai para o Histórico) ----------

checkinConfirmar.addEventListener("click", async () => {
  if (!resumoAtual || enviando) return;

  const usuarioAtual = obterUsuarioLogado();
  if (!usuarioAtual) {
    checkinErro.textContent = "Sessão inválida. Faça login novamente antes de confirmar a dispensação.";
    return;
  }

  enviando = true;
  checkinConfirmar.disabled = true;
  checkinVoltar.disabled = true;
  checkinConfirmar.textContent = "Registrando...";
  checkinErro.textContent = "";

  const { leito, prescricaoId, temFalta } = resumoAtual;

  try {
    // O back-end só precisa de QUEM dispensa e DE QUAL prescrição: ele escolhe os lotes, as quantidades,
    // calcula o valor, baixa o estoque, grava o histórico (com o funcionário que deu o aceite)
    // e atualiza o status da prescrição
    const resposta = await fetch(API_DISPENSACOES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        funcionario_id: usuarioAtual.funcionario_id,
        prescricao_id: prescricaoId,
      }),
    });

    let corpo: Record<string, unknown> = {};
    try {
      corpo = (await resposta.json()) as Record<string, unknown>;
    } catch {
      // resposta sem JSON: segue com a mensagem padrão
    }

    if (!resposta.ok) {
      throw new Error(String(corpo.erro ?? "") || `Falha ao registrar (status ${resposta.status}).`);
    }

    // O back-end responde 201 mesmo quando não havia estoque para dispensar nada (sem "id" na resposta)
    if (typeof corpo.id !== "number") {
      throw new Error(String(corpo.mensagem ?? "") || "Nenhum medicamento disponível para dispensação.");
    }

    // A dispensação foi registrada no back-end -> avisa o Histórico (outras abas) para recarregar
    avisarHistorico();

    // Avisos de estoque baixo enviados pelo back-end
    const alertas = Array.isArray(corpo.alertas) ? (corpo.alertas as unknown[]).map(String) : [];

    // ALTERAÇÃO (data/hora pt-BR): data e hora do registro, no formato brasileiro
    const registradaEm = formatarDataHora(new Date());

    // Fecha o check-in e volta para a lista de prescrições
    enviando = false;
    modal.classList.remove("aberto");
    resumoAtual = null;
    fecharDispensacao();
    mostrarMensagem(
      `Dispensação registrada (${leito}) em ${registradaEm} por ${usuarioAtual.nome} (${usuarioAtual.matricula}).` +
        (temFalta ? " Foi parcial: o restante continua pendente." : "") +
        (alertas.length > 0 ? ` ${alertas.join(" ")}` : ""),
    );
    await carregarMedicamentos(); // atualiza os saldos (e os alertas dos cards da fila)
  } catch (erro) {
    checkinErro.textContent = erro instanceof Error ? erro.message : "Não foi possível registrar a dispensação.";
    console.error(erro);
  } finally {
    enviando = false;
    checkinConfirmar.disabled = false;
    checkinVoltar.disabled = false;
    // Mantém o texto "parcial" se o check-in continuar aberto (ex.: erro no envio)
    checkinConfirmar.textContent = temFalta ? "Confirmar dispensação parcial" : "Confirmar dispensação";
  }
});

// ---------- Início ----------

// Ao abrir a página: carrega os medicamentos válidos (necessários para achar os lotes prescritos
// e para calcular os alertas dos cards) e mostra as prescrições recebidas
desenharCarrinho();
const carregamentoInicial: Promise<void> = carregarMedicamentos();
void recarregarPrescricoes();

// Atualiza o "há X min" e as novas prescrições a cada 30 segundos
window.setInterval(() => void recarregarPrescricoes(), 30000);

// Confere o estoque sozinho (também com a dispensação aberta). Se o medicamento que faltava
// foi reposto, a prévia é refeita e a prescrição é liberada. Não roda enquanto o check-in está aberto
// ou enquanto uma dispensação está sendo enviada, para não mudar o resumo que o usuário está conferindo.
function atualizarEstoqueAutomaticamente(): void {
  if (enviando || modal.classList.contains("aberto")) return;
  void carregarMedicamentos(true);
}

window.setInterval(atualizarEstoqueAutomaticamente, INTERVALO_ESTOQUE_MS);

// Ao voltar para esta aba, confere o estoque de novo (agora também com a dispensação aberta:
// a atualização só refaz a prévia, não mexe nos campos da prescrição)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") atualizarEstoqueAutomaticamente();
});

// Se outra página (ex.: Catálogo) gravar este sinal ao repor estoque, atualiza na hora
window.addEventListener("storage", (evento) => {
  if (evento.key === CHAVE_SINAL_ESTOQUE) atualizarEstoqueAutomaticamente();
});

// Torna este arquivo um módulo (cada página tem seu próprio escopo)
export {};