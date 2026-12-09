// ============================================================
// catalogo.ts - Página "Catálogo de Fármacos" (FarmaHosp)
// Responsável por: consumir a API,
// listar os medicamentos, pesquisar e filtrar por situação e quantidade
// na tabela, espelhar os campos no frasco, animar o cadastro e excluir.
// Também guarda e exibe o HISTÓRICO de medicamentos cadastrados e excluídos
// (com data, hora e login do usuário), com filtros por ação, nome, lote e período.
// Os medicamentos que já estão na API entram no histórico como cadastros simulados.
// ============================================================

// Chave onde o login guarda a sessão do usuário (a mesma usada no meulogin.ts)
import { CHAVE_SESSAO } from "./config.js";

// Endereço da API de medicamentos (ajuste a porta/rota conforme o seu back-end)
const API_URL: string = "https://farmahosp-bh74.onrender.com/medicamentos";

// Quantidade máxima de frascos exibidos na prateleira (2 andares x 4 frascos)
const MAX_PRATELEIRA: number = 8;

// Quantos frascos cabem em cada andar da prateleira
const POR_ANDAR: number = 4;

// Quantos dias antes do vencimento o frasco recebe o selo de alerta
const DIAS_ALERTA: number = 30;

// Limite padrão usado quando vem ?situacao=baixo-estoque pela tela Início
const LIMITE_BAIXO_ESTOQUE: number = 20;

// Situação possível de um lote (os nomes são as classes do CSS: .ok, .alerta, .vencido)
type Situacao = "ok" | "alerta" | "vencido";

// Valores possíveis do filtro da coluna "Situação":
// - "todas": sem filtro de situação
// - "criticos": vencidos + perto do vencimento (KPI âmbar)
// - "baixo-estoque": veio do KPI azul (preenche "Menor que" com 20)
// - Situacao: filtro direto do menu ("vencido", "alerta", "ok")
type FiltroSituacao = "todas" | Situacao | "criticos" | "baixo-estoque";

// Texto de cada opção do filtro de situação (usado na dica do ícone)
const ROTULOS_FILTRO: Record<FiltroSituacao, string> = {
  todas: "Todas",
  criticos: "Vencidos e perto do vencimento",
  "baixo-estoque": `Baixo estoque (< ${LIMITE_BAIXO_ESTOQUE} un.)`,
  vencido: "Vencidos",
  alerta: "Perto do vencimento",
  ok: "Válidos",
};

// Modelo de um medicamento (os nomes dos campos devem ser iguais aos retornados pela API)
// O campo "nome" guarda "Medicamento/Princípio Ativo"
interface Medicamento {
  id?: number; // Identificador gerado pelo banco
  nome: string; // Nome do medicamento / princípio ativo
  lote: string; // Código do lote
  validade: string; // Data de validade (AAAA-MM-DD)
  preco_unitario: number; // Preço de cada unidade
  quantidade: number; // Saldo em estoque
}

// Formato que o back-end realmente envia (colunas da tabela "medicamentos")
interface MedicamentoAPI {
  id: number;
  nome: string;
  lote: string;
  validade: string; // vem como "2027-11-20T00:00:00.000Z"
  preco: string | number; // o PostgreSQL devolve NUMERIC como texto
  estoque: number;
}

// ---------- Histórico: tipos e constantes ----------

// Ação registrada no histórico
type AcaoHistorico = "cadastrado" | "excluido";

// Valores do filtro "Ação" do histórico ("todos" = sem filtro)
type FiltroAcaoHistorico = "todos" | AcaoHistorico;

// Um registro do histórico (uma linha da tabela do pop-up)
interface RegistroHistorico {
  id: string; // Identificador único do registro
  acao: AcaoHistorico; // Cadastrado ou excluído
  dataHora: string; // Momento da ação (formato ISO, ex.: "2026-12-09T17:32:10.000Z")
  usuario: string; // Login de quem fez a ação
  nome: string; // Nome do medicamento / princípio ativo
  lote: string; // Código do lote
  validade: string; // Validade do lote (AAAA-MM-DD)
  quantidade: number; // Quantidade cadastrada ou excluída
  motivo?: string; // Motivo informado (só existe nas exclusões)
}

// Chave usada para guardar o histórico no navegador (localStorage)
const CHAVE_HISTORICO: string = "farmahosp-historico-medicamentos";

// ---------- Histórico: cadastros SIMULADOS dos medicamentos que já vêm da API ----------
// A API só devolve o estoque atual (não informa quando nem quem cadastrou cada lote).
// Para o histórico já nascer preenchido, cada medicamento da API entra como "cadastrado",
// com uma data e um cadastrante FICTÍCIOS. Para desligar, troque para false.
const SIMULAR_CADASTROS_DA_API: boolean = true;

// Funcionários usados no sorteio fixo dos cadastros simulados (mesmo formato do login real)
const CADASTRANTES_FICTICIOS: string[] = [
  "Ana Paula Costa (mat. FARM001)",
  "Carlos Eduardo Mendes (mat. FARM002)",
  "Mariana Rocha Silva (mat. FARM003)",
];

// Texto usado quando não foi possível descobrir quem está logado
const USUARIO_DESCONHECIDO: string = "Usuário não identificado";

// Remove do nome a forma farmacêutica (cápsula, comprimido, ampola...), o volume
// da embalagem (ex.: "2mL" depois de "Ampola") e a via "IV".
// "Dipirona Sódica 500mg/mL Ampola 2mL" -> "Dipirona Sódica 500mg/mL"
function limparNome(nome: string): string {
  return nome
    .replace(/\s+(?:frasco-ampola|frasco|ampola|bolsa|seringa|c[aá]psula|comprimido)(?:\s+\d+(?:,\d+)?\s?ml)?(?=\s|$)/gi, "")
    .replace(/\s+IV(?=\s|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// API -> modelo usado na tela
function deAPI(m: MedicamentoAPI): Medicamento {
  return {
    id: m.id,
    nome: limparNome(m.nome),
    lote: m.lote,
    validade: m.validade,
    preco_unitario: Number(m.preco),
    quantidade: m.estoque,
  };
}

// Modelo da tela -> corpo do POST
function paraAPI(m: Medicamento) {
  return {
    nome: m.nome,
    lote: m.lote,
    validade: m.validade,
    preco: m.preco_unitario,
    estoque: m.quantidade,
  };
}

// Busca um elemento pelo id e avisa com clareza se ele não existir no HTML
function obter<T extends HTMLElement>(id: string): T {
  // Procura o elemento no documento
  const elemento = document.getElementById(id);
  // Se não encontrar, lança um erro com o nome do id (aparece no Console do navegador)
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no HTML.`);
  // Devolve o elemento com o tipo correto
  return elemento as T;
}

// ---------- Referências aos elementos da tela (ids do catalogo.html) ----------

// Aviso de sucesso ou erro
const mensagem = obter<HTMLElement>("mensagem");

// Formulário e campos
const formulario = obter<HTMLFormElement>("form-lote");
const campoNome = obter<HTMLInputElement>("nome-medicamento");
const campoLote = obter<HTMLInputElement>("lote");
const campoValidade = obter<HTMLInputElement>("validade");
const campoPreco = obter<HTMLInputElement>("preco-unitario");
const campoQuantidade = obter<HTMLInputElement>("quantidade");

// Barra de pesquisa acima da tabela
const campoBusca = obter<HTMLInputElement>("busca");

// Filtro de situação (ao lado de "Situação")
const btnFiltroSituacao = obter<HTMLButtonElement>("btn-filtro-situacao");
const menuFiltroSituacao = obter<HTMLElement>("menu-filtro-situacao");

// Filtro de quantidade (ao lado de "Quantidade")
const btnFiltroQuantidade = obter<HTMLButtonElement>("btn-filtro-quantidade");
const menuFiltroQuantidade = obter<HTMLElement>("menu-filtro-quantidade");
const campoMenorQue = obter<HTMLInputElement>("filtro-menor-que");
const campoMaiorQue = obter<HTMLInputElement>("filtro-maior-que");
const btnLimparQuantidade = obter<HTMLButtonElement>("btn-limpar-quantidade");

// Corpo da tabela
const tabela = obter<HTMLTableSectionElement>("tabela-estoque");

// Frasco grande e seus textos
const frasco = obter<HTMLElement>("frasco");
const rotuloNome = obter<HTMLElement>("rotulo-nome");
const rotuloLote = obter<HTMLElement>("rotulo-lote");
const rotuloValidade = obter<HTMLElement>("rotulo-validade");
const contador = obter<HTMLElement>("contador");

// A prateleira tem 2 andares.
// "prateleira" é o conjunto todo (usado para calcular o destino da animação)
const prateleira = obter<HTMLElement>("prateleira");
// "andarSuperior" e "andarInferior" são onde os frascos pequenos são colocados
const andarSuperior = obter<HTMLElement>("frascos-andar-superior");
const andarInferior = obter<HTMLElement>("frascos-andar-inferior");

// Pop-up de exclusão
const modal = obter<HTMLElement>("modal");
const modalTexto = obter<HTMLElement>("modal-texto");
const modalMotivo = obter<HTMLTextAreaElement>("modal-motivo");
const modalErro = obter<HTMLElement>("modal-erro");
const modalCancelar = obter<HTMLButtonElement>("modal-cancelar");
const modalConfirmar = obter<HTMLButtonElement>("modal-confirmar");

// Histórico: botão que abre o pop-up e elementos do pop-up
const btnHistorico = obter<HTMLButtonElement>("btn-historico");
const modalHistorico = obter<HTMLElement>("modal-historico");
const btnFecharHistorico = obter<HTMLButtonElement>("historico-fechar");
const filtroHistTipo = obter<HTMLSelectElement>("hist-filtro-tipo");
const filtroHistNome = obter<HTMLInputElement>("hist-filtro-nome");
const filtroHistLote = obter<HTMLInputElement>("hist-filtro-lote");
const filtroHistDe = obter<HTMLInputElement>("hist-filtro-de");
const filtroHistAte = obter<HTMLInputElement>("hist-filtro-ate");
const btnLimparHistorico = obter<HTMLButtonElement>("hist-limpar");
const contagemHistorico = obter<HTMLElement>("historico-contagem");
const tabelaHistorico = obter<HTMLTableSectionElement>("tabela-historico");

// Medicamento que está aguardando confirmação de exclusão (null = nenhum)
let medicamentoParaExcluir: Medicamento | null = null;

// Lista completa vinda da API. A tabela mostra apenas a parte que passa na busca e nos filtros
let listaAtual: Medicamento[] = [];

// Lê ?situacao= da URL ao abrir a página (ex.: ?situacao=baixo-estoque ou ?situacao=criticos)
function obterFiltroInicial(): FiltroSituacao {
  const valor = new URLSearchParams(window.location.search).get("situacao")?.toLowerCase();
  if (
    valor === "baixo-estoque" ||
    valor === "criticos" ||
    valor === "vencido" ||
    valor === "alerta" ||
    valor === "ok"
  ) {
    return valor;
  }
  return "todas";
}

// Filtro de situação escolhido na URL ou no menu de Situação
let filtroSituacao: FiltroSituacao = obterFiltroInicial();

// Se veio do KPI azul (?situacao=baixo-estoque), já preenche "Menor que" com 20
if (filtroSituacao === "baixo-estoque" && !campoMenorQue.value) {
  campoMenorQue.value = String(LIMITE_BAIXO_ESTOQUE);
}

// ---------- Funções de apoio ----------

// Converte "2027-05-31" em "31/05/2027"
function formatarData(dataISO: string): string {
  // Usa só os 10 primeiros caracteres (ignora hora, se a API enviar)
  const [ano, mes, dia] = dataISO.slice(0, 10).split("-");
  // Monta no padrão brasileiro
  return `${dia}/${mes}/${ano}`;
}

// Converte 24.9 em "R$ 24,90"
function formatarPreco(valor: number): string {
  // Usa o formato de moeda do Brasil
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Descobre se o lote está válido, perto de vencer ou vencido
function calcularSituacao(dataISO: string): { classe: Situacao; texto: string } {
  // Separa ano, mês e dia da validade
  const [ano, mes, dia] = dataISO.slice(0, 10).split("-").map(Number);
  // Cria a data de validade (mês começa em 0 no JavaScript)
  const validade = new Date(ano, mes - 1, dia);
  // Data de hoje, sem horas
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  // Diferença em dias entre a validade e hoje
  const dias = Math.round((validade.getTime() - hoje.getTime()) / 86400000);
  // Já passou da validade
  if (dias < 0) return { classe: "vencido", texto: "Vencido" };
  // Vence em breve
  if (dias <= DIAS_ALERTA) return { classe: "alerta", texto: "Vence em breve" };
  // Dentro da validade
  return { classe: "ok", texto: "Válido" };
}

// Guarda o temporizador que esconde a mensagem (para poder cancelá-lo)
let temporizadorMensagem: number = 0;

// Mostra uma mensagem de sucesso (some em 1,5 s) ou de erro (some em 4 s)
function mostrarMensagem(texto: string, erro: boolean = false): void {
  // Cancela o temporizador anterior, para uma mensagem nova não ser apagada cedo demais
  window.clearTimeout(temporizadorMensagem);
  // Escreve o texto
  mensagem.textContent = texto;
  // Define a classe para colorir conforme o tipo
  mensagem.className = erro ? "mensagem erro" : "mensagem sucesso";
  // Tempo na tela em milissegundos: o erro fica mais tempo para dar tempo de ler
  const duracao = erro ? 4000 : 1500;
  // Depois desse tempo, esconde a mensagem (a classe "mensagem" sozinha fica oculta pelo CSS)
  temporizadorMensagem = window.setTimeout(() => {
    mensagem.textContent = "";
    mensagem.className = "mensagem";
  }, duracao);
}

// ---------- 1) Texto ao vivo no frasco ----------

// Nome digitado -> rótulo
campoNome.addEventListener("input", () => {
  // Se estiver vazio, volta ao texto padrão
  rotuloNome.textContent = campoNome.value.trim() || "Nome do medicamento";
});

// Lote digitado -> rótulo
campoLote.addEventListener("input", () => {
  // Se estiver vazio, mostra o traço
  rotuloLote.textContent = campoLote.value.trim() || "—";
});

// Validade escolhida -> rótulo e selo de situação do frasco grande
campoValidade.addEventListener("input", () => {
  // Remove qualquer situação anterior
  frasco.classList.remove("ok", "alerta", "vencido");
  // Sem data: volta ao padrão
  if (!campoValidade.value) {
    rotuloValidade.textContent = "--/--/----";
    return;
  }
  // Mostra a data formatada
  rotuloValidade.textContent = formatarData(campoValidade.value);
  // Aplica a classe da situação (o CSS desenha o selo e escurece o vidro se vencido)
  frasco.classList.add(calcularSituacao(campoValidade.value).classe);
});

// ---------- 2) Contagem animada de frascos ----------

// Número exibido no momento (a próxima contagem parte dele)
let contagemAtual: number = 0;

// Guarda o quadro de animação em andamento, para poder cancelá-lo
let quadroContagem: number = 0;

// Anima o número do contador até o valor desejado
function animarContagem(destino: number): void {
  // Cancela uma contagem anterior que ainda esteja rodando
  cancelAnimationFrame(quadroContagem);
  // Ponto de partida
  const inicio = contagemAtual;
  // Duração em milissegundos
  const duracao = 600;
  // Instante em que começou
  const t0 = performance.now();
  // Função executada a cada quadro
  function passo(agora: number): void {
    // Progresso de 0 a 1
    const progresso = Math.min((agora - t0) / duracao, 1);
    // Valor intermediário (inteiro)
    contagemAtual = Math.round(inicio + (destino - inicio) * progresso);
    // Atualiza o número no frasco
    contador.textContent = String(contagemAtual);
    // Continua até terminar
    if (progresso < 1) quadroContagem = requestAnimationFrame(passo);
  }
  // Inicia a animação
  quadroContagem = requestAnimationFrame(passo);
}

// Ao digitar a quantidade, dispara a contagem
campoQuantidade.addEventListener("input", () => {
  // Converte para número (inválido vira 0)
  animarContagem(Math.max(0, parseInt(campoQuantidade.value, 10) || 0));
});

// ---------- 3) Prateleira (2 andares) ----------

// Cria um frasco pequeno (mesma estrutura que o CSS espera)
function criarMini(m: Medicamento, entrando: boolean): HTMLElement {
  // Frasco com a classe da situação (.ok, .alerta ou .vencido)
  const mini = document.createElement("div");
  mini.className = `mini ${calcularSituacao(m.validade).classe}`;
  // Animação de "pousar" na prateleira, quando for o frasco novo
  if (entrando) mini.classList.add("entrando");
  // Mostra detalhes ao passar o mouse
  mini.title = `${m.nome} - Lote ${m.lote} - Val. ${formatarData(m.validade)}`;
  // Monta as partes internas do frasco
  mini.innerHTML =
    '<div class="mini-tampa"></div>' +
    '<div class="mini-corpo"><div class="mini-vidro"></div>' +
    '<div class="mini-rotulo"></div></div><div class="estado"></div>';
  // Escreve o nome no rótulo com textContent (seguro contra HTML injetado)
  (mini.querySelector(".mini-rotulo") as HTMLElement).textContent = m.nome;
  // Devolve o frasco pronto
  return mini;
}

// Desenha os últimos frascos cadastrados distribuídos em 2 andares.
// O andar de baixo enche primeiro; quando tiver POR_ANDAR frascos, o resto sobe para o andar de cima.
function desenharPrateleira(lista: Medicamento[], animarUltimo: boolean): void {
  // Limpa os dois andares
  andarSuperior.innerHTML = "";
  andarInferior.innerHTML = "";
  // Pega só os mais recentes (no máximo MAX_PRATELEIRA)
  const recentes = lista.slice(-MAX_PRATELEIRA);
  // Cria um frasco para cada medicamento e escolhe o andar pelo índice
  recentes.forEach((m, i) => {
    // Só o último da lista anima, e apenas se foi pedido
    const mini = criarMini(m, animarUltimo && i === recentes.length - 1);
    // Índices 0 a 3 vão para o andar de baixo; os demais, para o de cima
    (i < POR_ANDAR ? andarInferior : andarSuperior).appendChild(mini);
  });
}

// Faz o frasco grande ir até a prateleira (que fica AO LADO dele);
// a Promise termina junto com a animação
function guardarFrasco(): Promise<void> {
  // Posições do frasco grande e da prateleira na tela
  const origem = frasco.getBoundingClientRect();
  const alvo = prateleira.getBoundingClientRect();
  // Distância vertical entre a base do frasco e a base da prateleira
  const queda = alvo.bottom - origem.bottom;
  // Distância horizontal entre o centro do frasco e o centro da prateleira
  const deslocX = alvo.left + alvo.width / 2 - (origem.left + origem.width / 2);
  // Entrega as distâncias ao CSS pelas variáveis --queda e --desloc-x
  frasco.style.setProperty("--queda", `${queda}px`);
  frasco.style.setProperty("--desloc-x", `${deslocX}px`);
  // Devolve uma Promise resolvida no fim da animação
  return new Promise((resolve) => {
    // Garante que o encerramento aconteça uma única vez
    let terminou = false;
    // Função que encerra a animação
    const terminar = (): void => {
      if (terminou) return;
      terminou = true;
      // Remove a classe para o frasco poder reaparecer
      frasco.classList.remove("guardando");
      // Informa que terminou
      resolve();
    };
    // Escuta o término da animação "guardar"
    frasco.addEventListener("animationend", terminar, { once: true });
    // Segurança: se o evento não disparar (animações desativadas no sistema), segue depois de 1,5 s
    window.setTimeout(terminar, 1500);
    // Dispara a animação
    frasco.classList.add("guardando");
  });
}

// ---------- 4) Comunicação com a API ----------

// Lista todos os medicamentos (GET)
async function buscarMedicamentos(): Promise<Medicamento[]> {
  // Faz a requisição
  const resposta = await fetch(API_URL);
  // Interrompe se o servidor respondeu com erro
  if (!resposta.ok) throw new Error(`Falha ao listar (status ${resposta.status}).`);
  // Converte o JSON da API para o modelo da tela
  const dados = (await resposta.json()) as MedicamentoAPI[];
  return dados.map(deAPI);
}

// Cadastra um novo medicamento (POST)
async function enviarMedicamento(dados: Medicamento): Promise<void> {
  // Envia os dados em JSON
  const resposta = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(paraAPI(dados)),
  });
  // Interrompe se houve erro
  if (!resposta.ok) throw new Error(`Falha ao cadastrar (status ${resposta.status}).`);
}

// Exclui um medicamento informando o motivo (DELETE)
async function excluirMedicamento(id: number, motivo: string): Promise<void> {
  // Envia o motivo no corpo da requisição
  const resposta = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motivo }),
  });
  // Interrompe se houve erro
  if (!resposta.ok) throw new Error(`Falha ao excluir (status ${resposta.status}).`);
}

// ---------- 5) Tabela, pesquisa e filtros de Situação e Quantidade ----------

// Cria uma célula de texto simples
function criarCelula(texto: string): HTMLTableCellElement {
  // Cria o <td>
  const td = document.createElement("td");
  // Escreve o texto de forma segura
  td.textContent = texto;
  // Devolve a célula
  return td;
}

// Remove acentos e maiúsculas, para a busca tratar "Amoxicilina" e "amoxicilina" como iguais
function normalizar(texto: string): string {
  // NFD separa a letra do acento; o replace apaga só os acentos
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Converte o valor numérico digitado em "Menor que" / "Maior que" (ou null se vazio/inválido)
function lerNumeroFiltro(input: HTMLInputElement): number | null {
  const bruto = input.value.trim();
  if (bruto === "") return null;
  const num = Number(bruto);
  return Number.isFinite(num) ? num : null;
}

// Verifica se um medicamento atende ao filtro da coluna "Situação"
function correspondeSituacao(situacao: Situacao, filtro: FiltroSituacao): boolean {
  if (filtro === "todas" || filtro === "baixo-estoque") return true;
  if (filtro === "criticos") return situacao === "vencido" || situacao === "alerta";
  return situacao === filtro;
}

// Verifica se a quantidade do medicamento atende aos campos "Menor que" e "Maior que"
function correspondeQuantidade(
  quantidade: number,
  menorQue: number | null,
  maiorQue: number | null,
): boolean {
  if (menorQue !== null && !(quantidade < menorQue)) return false;
  if (maiorQue !== null && !(quantidade > maiorQue)) return false;
  return true;
}

// Atualiza o estado visual dos dois ícones de filtro (Situação e Quantidade)
function atualizarIndicadoresFiltros(menorQue: number | null, maiorQue: number | null): void {
  const situacaoAtiva = filtroSituacao !== "todas" && filtroSituacao !== "baixo-estoque";
  btnFiltroSituacao.classList.toggle("btn-filtro--ativo", situacaoAtiva);
  const dicaSituacao = situacaoAtiva ? `Filtro: ${ROTULOS_FILTRO[filtroSituacao]}` : "Filtrar por situação";
  btnFiltroSituacao.title = dicaSituacao;
  btnFiltroSituacao.setAttribute("aria-label", dicaSituacao);

  menuFiltroSituacao.querySelectorAll<HTMLElement>(".menu-filtro__item").forEach((item) => {
    item.setAttribute("aria-checked", String(item.dataset.valor === filtroSituacao));
  });

  const quantidadeAtiva = menorQue !== null || maiorQue !== null;
  btnFiltroQuantidade.classList.toggle("btn-filtro--ativo", quantidadeAtiva);
  const partesQtd: string[] = [];
  if (menorQue !== null) partesQtd.push(`< ${menorQue}`);
  if (maiorQue !== null) partesQtd.push(`> ${maiorQue}`);
  const dicaQtd = quantidadeAtiva ? `Quantidade: ${partesQtd.join(" e ")}` : "Filtrar por quantidade";
  btnFiltroQuantidade.title = dicaQtd;
  btnFiltroQuantidade.setAttribute("aria-label", dicaQtd);
}

// Aplica pesquisa, filtro de Situação e filtro de Quantidade sobre a lista e redesenha a tabela
function aplicarFiltro(): void {
  const termo = normalizar(campoBusca.value.trim());
  const menorQue = lerNumeroFiltro(campoMenorQue);
  const maiorQue = lerNumeroFiltro(campoMaiorQue);

  atualizarIndicadoresFiltros(menorQue, maiorQue);

  const filtrada = listaAtual.filter((m) => {
    const passaBusca = !termo || normalizar(`${m.nome} ${m.lote}`).includes(termo);
    const situacao = calcularSituacao(m.validade).classe;
    const passaSituacao = correspondeSituacao(situacao, filtroSituacao);
    const passaQuantidade = correspondeQuantidade(m.quantidade, menorQue, maiorQue);
    return passaBusca && passaSituacao && passaQuantidade;
  });

  let textoVazio = "Nenhum medicamento cadastrado.";
  if (listaAtual.length > 0) {
    if (termo) textoVazio = "Nenhum medicamento encontrado.";
    else if (menorQue !== null || maiorQue !== null) {
      textoVazio = "Nenhum medicamento corresponde à quantidade informada.";
    } else if (filtroSituacao !== "todas") {
      textoVazio = "Nenhum medicamento nesta situação.";
    }
  }

  desenharTabela(filtrada, textoVazio);
}

// A cada letra digitada na busca, atualiza a tabela
campoBusca.addEventListener("input", aplicarFiltro);

// ---------- Menus suspensos (Situação e Quantidade) ----------

function posicionarMenuEmbaixo(botao: HTMLElement, menu: HTMLElement): void {
  menu.hidden = false;
  const caixa = botao.getBoundingClientRect();
  const largura = menu.offsetWidth;
  const esquerda = Math.max(8, Math.min(caixa.right - largura, window.innerWidth - largura - 8));
  menu.style.top = `${caixa.bottom + 6}px`;
  menu.style.left = `${esquerda}px`;
}

function fecharMenusFiltro(): void {
  menuFiltroSituacao.hidden = true;
  btnFiltroSituacao.setAttribute("aria-expanded", "false");
  menuFiltroQuantidade.hidden = true;
  btnFiltroQuantidade.setAttribute("aria-expanded", "false");
}

function alternarMenu(botao: HTMLButtonElement, menu: HTMLElement): void {
  const estavaAberto = !menu.hidden;
  fecharMenusFiltro();
  if (!estavaAberto) {
    posicionarMenuEmbaixo(botao, menu);
    botao.setAttribute("aria-expanded", "true");
  }
}

// Clique no ícone de Situação
btnFiltroSituacao.addEventListener("click", () => {
  alternarMenu(btnFiltroSituacao, menuFiltroSituacao);
});

// Clique no ícone de Quantidade
btnFiltroQuantidade.addEventListener("click", () => {
  alternarMenu(btnFiltroQuantidade, menuFiltroQuantidade);
  if (!menuFiltroQuantidade.hidden) {
    campoMenorQue.focus();
  }
});

// Clique numa opção de Situação
menuFiltroSituacao.querySelectorAll<HTMLElement>(".menu-filtro__item").forEach((item) => {
  item.addEventListener("click", () => {
    filtroSituacao = (item.dataset.valor as FiltroSituacao) ?? "todas";
    fecharMenusFiltro();
    aplicarFiltro();
    tabela.closest<HTMLElement>(".tabela-rolagem")?.scrollTo({ top: 0 });
  });
});

// Digitação em "Menor que" ou "Maior que" filtra a coluna Quantidade na hora
const aoDigitarQuantidade = (): void => {
  if (filtroSituacao === "baixo-estoque") {
    filtroSituacao = "todas";
  }
  aplicarFiltro();
};

campoMenorQue.addEventListener("input", aoDigitarQuantidade);
campoMaiorQue.addEventListener("input", aoDigitarQuantidade);

// Botão "Limpar quantidade"
btnLimparQuantidade.addEventListener("click", () => {
  campoMenorQue.value = "";
  campoMaiorQue.value = "";
  if (filtroSituacao === "baixo-estoque") {
    filtroSituacao = "todas";
  }
  aplicarFiltro();
  tabela.closest<HTMLElement>(".tabela-rolagem")?.scrollTo({ top: 0 });
});

// Clique fora dos botões e menus fecha ambos
document.addEventListener("click", (evento) => {
  const alvo = evento.target as Node;
  const dentroSituacao = menuFiltroSituacao.contains(alvo) || btnFiltroSituacao.contains(alvo);
  const dentroQuantidade = menuFiltroQuantidade.contains(alvo) || btnFiltroQuantidade.contains(alvo);
  if (!dentroSituacao && !dentroQuantidade) {
    fecharMenusFiltro();
  }
});

// Tecla Esc fecha os menus e devolve o foco ao botão que estava aberto
document.addEventListener("keydown", (evento) => {
  if (evento.key !== "Escape") return;
  if (!menuFiltroSituacao.hidden) {
    fecharMenusFiltro();
    btnFiltroSituacao.focus();
  } else if (!menuFiltroQuantidade.hidden) {
    fecharMenusFiltro();
    btnFiltroQuantidade.focus();
  }
});

// Se rolar ou redimensionar, fecha os menus para não ficarem deslocados
tabela.closest<HTMLElement>(".tabela-rolagem")?.addEventListener("scroll", fecharMenusFiltro);
window.addEventListener("scroll", fecharMenusFiltro, { passive: true });
window.addEventListener("resize", fecharMenusFiltro);

// ---------- Tabela ----------

// Mantém o cabeçalho da tabela fixo no topo enquanto a lista rola
function fixarCabecalho(): void {
  document.querySelectorAll<HTMLElement>(".tabela-rolagem thead th").forEach((th) => {
    const fundo = getComputedStyle(th).backgroundColor;
    const transparente = fundo === "rgba(0, 0, 0, 0)" || fundo === "transparent";
    th.style.position = "sticky";
    th.style.top = "0";
    th.style.zIndex = "1";
    th.style.backgroundColor = transparente ? "#eef3fa" : fundo;
  });
}

// Desenha a tabela (Medicamento, Lote, Validade, Preço Unitário, Saldo, Situação, Excluir)
// A altura do quadro é FIXA em 10 linhas (definida no catalogo.css): o que passar disso rola
function desenharTabela(lista: Medicamento[], textoVazio: string = "Nenhum medicamento cadastrado."): void {
  // Limpa as linhas antigas
  tabela.innerHTML = "";
  // Sem dados: mostra uma linha informativa
  if (lista.length === 0) {
    const vazia = document.createElement("tr");
    const celula = criarCelula(textoVazio);
    celula.colSpan = 7;
    vazia.appendChild(celula);
    tabela.appendChild(vazia);
    return;
  }
  // Cria uma linha por medicamento
  lista.forEach((m) => {
    // Linha
    const linha = document.createElement("tr");

    // Coluna Medicamento: nome em uma linha só; se for muito longo, é cortado com "…" (o nome inteiro aparece ao passar o mouse)
    const tdNome = document.createElement("td");
    const nome = document.createElement("span");
    nome.className = "celula-nome";
    nome.textContent = m.nome;
    nome.title = m.nome;
    tdNome.appendChild(nome);
    linha.appendChild(tdNome);

    // Colunas Lote e Validade, seguidas do Preço Unitário (à direita da validade) e do Saldo
    linha.appendChild(criarCelula(m.lote));
    linha.appendChild(criarCelula(formatarData(m.validade)));
    linha.appendChild(criarCelula(formatarPreco(m.preco_unitario)));
    linha.appendChild(criarCelula(String(m.quantidade)));

    // Coluna Situação com o selo colorido
    const situacao = calcularSituacao(m.validade);
    const tdSituacao = document.createElement("td");
    const selo = document.createElement("span");
    selo.className = `selo ${situacao.classe}`;
    selo.textContent = situacao.texto;
    tdSituacao.appendChild(selo);
    linha.appendChild(tdSituacao);

    // Coluna Excluir com a lixeira
    const tdExcluir = document.createElement("td");
    const lixeira = document.createElement("button");
    lixeira.type = "button";
    lixeira.className = "btn-lixeira";
    lixeira.textContent = "🗑";
    lixeira.setAttribute("aria-label", `Excluir ${m.nome}`);
    // Ao clicar, abre o pop-up de confirmação
    lixeira.addEventListener("click", () => abrirModal(m));
    tdExcluir.appendChild(lixeira);
    linha.appendChild(tdExcluir);

    // Insere a linha na tabela
    tabela.appendChild(linha);
  });
}

// Carrega a lista da API e atualiza tabela e prateleira
async function carregarCatalogo(animarUltimo: boolean = false): Promise<void> {
  try {
    // Busca os dados e garante a ordem do mais antigo para o mais novo
    const lista = (await buscarMedicamentos()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    // Guarda a lista completa e desenha a tabela respeitando a busca e os filtros já escolhidos
    listaAtual = lista;
    aplicarFiltro();
    // Atualiza a prateleira (ela sempre mostra os mais recentes, independente da busca e do filtro)
    desenharPrateleira(lista, animarUltimo);
  } catch (erro) {
    // Avisa o usuário e registra o detalhe no console
    mostrarMensagem("Não foi possível carregar o catálogo. Tente novamente mais tarde.", true);
    console.error(erro);
  }
}

// ---------- 6) Pop-up de exclusão ----------

// Abre o pop-up para o medicamento escolhido
function abrirModal(m: Medicamento): void {
  // Guarda qual medicamento será excluído
  medicamentoParaExcluir = m;
  // Escreve a pergunta de confirmação
  modalTexto.textContent = `Deseja excluir ${m.nome} (lote ${m.lote})?`;
  // Limpa motivo e erro anteriores
  modalMotivo.value = "";
  modalErro.textContent = "";
  // Mostra o pop-up
  modal.classList.add("aberto");
  // Coloca o cursor no campo do motivo
  modalMotivo.focus();
}

// Fecha o pop-up sem excluir
function fecharModal(): void {
  // Esconde o pop-up
  modal.classList.remove("aberto");
  // Esquece o medicamento selecionado
  medicamentoParaExcluir = null;
}

// Botão Cancelar
modalCancelar.addEventListener("click", fecharModal);

// Botão Excluir (confirmar)
modalConfirmar.addEventListener("click", async () => {
  // Segurança: precisa haver um medicamento selecionado
  if (!medicamentoParaExcluir || medicamentoParaExcluir.id === undefined) return;
  // HISTÓRICO: guarda uma cópia do medicamento, pois fecharModal() limpa a variável original
  const excluido: Medicamento = medicamentoParaExcluir;
  // O motivo é obrigatório
  const motivo = modalMotivo.value.trim();
  if (!motivo) {
    modalErro.textContent = "Informe o motivo da exclusão.";
    return;
  }
  try {
    // Envia a exclusão com o motivo
    await excluirMedicamento(medicamentoParaExcluir.id, motivo);
    // HISTÓRICO: a exclusão deu certo, então registra (data/hora + login + motivo)
    registrarHistorico("excluido", excluido, motivo);
    // Fecha o pop-up e avisa o usuário
    fecharModal();
    mostrarMensagem("Medicamento excluído com sucesso.");
    // Atualiza a lista
    await carregarCatalogo();
  } catch (erro) {
    // Mostra o erro dentro do pop-up
    modalErro.textContent = "Não foi possível excluir. Tente novamente.";
    console.error(erro);
  }
});

// ---------- 7) Cadastro (botão "Cadastrar") ----------

// Devolve o frasco grande e o formulário ao estado inicial
function limparTudo(): void {
  // Zera os campos
  formulario.reset();
  // Restaura os textos do rótulo
  rotuloNome.textContent = "Nome do medicamento";
  rotuloLote.textContent = "—";
  rotuloValidade.textContent = "--/--/----";
  // Remove o selo de situação
  frasco.classList.remove("ok", "alerta", "vencido");
  // Zera a contagem
  animarContagem(0);
}

// Executa quando o formulário é enviado
formulario.addEventListener("submit", async (evento) => {
  // Impede o recarregamento da página
  evento.preventDefault();

  // Monta o objeto com o que foi digitado
  const novo: Medicamento = {
    nome: campoNome.value.trim(),
    lote: campoLote.value.trim(),
    validade: campoValidade.value,
    preco_unitario: parseFloat(campoPreco.value) || 0,
    quantidade: parseInt(campoQuantidade.value, 10) || 0,
  };

  // Inicia o carregamento: o frasco balança até a API responder
  frasco.classList.add("girando");
  // Evita cliques duplos
  formulario.querySelectorAll("button").forEach((b) => (b.disabled = true));

  try {
    // Envia para a API e espera terminar
    await enviarMedicamento(novo);
    // HISTÓRICO: o cadastro deu certo, então registra (data/hora + login de quem cadastrou)
    registrarHistorico("cadastrado", novo);
    // Para o balanço
    frasco.classList.remove("girando");
    // Anima o frasco indo para a prateleira
    await guardarFrasco();
    // Limpa o formulário e o frasco
    limparTudo();
    // O frasco grande reaparece, vazio, com a animação "surgir"
    frasco.classList.add("surgindo");
    frasco.addEventListener("animationend", () => frasco.classList.remove("surgindo"), { once: true });
    // Mostra sucesso
    mostrarMensagem("Medicamento cadastrado com sucesso!");
    // Recarrega a lista; o novo frasco pousa na prateleira com animação
    await carregarCatalogo(true);
  } catch (erro) {
    // Para o balanço e avisa o erro
    frasco.classList.remove("girando");
    mostrarMensagem("Erro ao cadastrar o medicamento. Tente novamente.", true);
    console.error(erro);
  } finally {
    // Reativa os botões, com sucesso ou erro
    formulario.querySelectorAll("button").forEach((b) => (b.disabled = false));
  }
});

// ---------- 8) Histórico de medicamentos cadastrados e excluídos ----------
// O histórico fica guardado no navegador (localStorage), no mesmo computador em que a ação foi feita.
// Todo o acesso ao armazenamento está nas funções lerHistorico() e salvarHistorico():
// se o back-end passar a guardar o histórico, só essas duas funções precisam mudar.

// Descobre quem está logado lendo a sessão gravada pelo login (CHAVE_SESSAO).
// Aceita { funcionario: { nome, matricula } } ou { nome, matricula } direto, como no meulogin.ts.
// Devolve "Nome (mat. 12345)"; sem sessão válida, devolve "Usuário não identificado".
function obterUsuarioLogado(): string {
  try {
    // A sessão fica no sessionStorage; se não estiver lá, tenta o localStorage
    const bruto = sessionStorage.getItem(CHAVE_SESSAO) ?? localStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return USUARIO_DESCONHECIDO;
    // Converte o texto salvo em objeto
    const lido = JSON.parse(bruto) as Record<string, unknown>;
    // Os dados podem estar dentro de "funcionario" ou direto no objeto
    const dados = (typeof lido.funcionario === "object" && lido.funcionario !== null ? lido.funcionario : lido) as Record<string, unknown>;
    // Nome e matrícula (a matrícula é o "login" do funcionário)
    const nome = String(dados.nome ?? "").trim();
    const matricula = String(dados.matricula ?? "").trim();
    if (nome && matricula) return `${nome} (mat. ${matricula})`;
    if (matricula) return `mat. ${matricula}`;
    if (nome) return nome;
  } catch {
    // Sessão ilegível ou armazenamento bloqueado: cai no texto padrão abaixo
  }
  return USUARIO_DESCONHECIDO;
}

// Gera um registro "cadastrado" simulado para cada medicamento que está na API.
// É DETERMINÍSTICO: o mesmo medicamento sempre recebe a mesma data e o mesmo cadastrante
// (calculados a partir do id), então o histórico não muda a cada vez que a página abre.
function gerarCadastrosDaApi(): RegistroHistorico[] {
  // Recurso desligado: não gera nada
  if (!SIMULAR_CADASTROS_DA_API) return [];

  // Lotes que já têm um cadastro REAL no histórico (esses não ganham registro simulado, para não duplicar)
  const lotesReais = new Set(
    lerHistorico()
      .filter((r) => r.acao === "cadastrado")
      .map((r) => normalizar(r.lote)),
  );

  // Data de partida da simulação: 05/01/2026, às 08:00
  const inicio = new Date(2026, 0, 5, 8, 0, 0);
  const agora = Date.now();

  return listaAtual
    .filter((m) => m.id !== undefined && !lotesReais.has(normalizar(m.lote)))
    .map((m) => {
      const id = m.id as number;
      // A cada medicamento, a data avança 3 dias e meio em relação ao anterior
      const dias = Math.floor((id - 1) * 3.5);
      // Horário entre 08:00 e 16:59, variando com o id
      const minutos = (id * 37) % 540;
      const data = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + dias, 8, minutos);
      // Nunca cria um cadastro "no futuro"
      const dataHora = new Date(Math.min(data.getTime(), agora)).toISOString();
      return {
        id: `api-${id}`,
        acao: "cadastrado" as AcaoHistorico,
        dataHora,
        // Revezamento fixo entre os três funcionários
        usuario: CADASTRANTES_FICTICIOS[id % CADASTRANTES_FICTICIOS.length],
        nome: m.nome,
        lote: m.lote,
        validade: m.validade,
        quantidade: m.quantidade,
      };
    });
}

// Lê o histórico guardado no navegador (devolve lista vazia se não houver nada)
function lerHistorico(): RegistroHistorico[] {
  try {
    const bruto = localStorage.getItem(CHAVE_HISTORICO);
    if (!bruto) return [];
    const dados: unknown = JSON.parse(bruto);
    return Array.isArray(dados) ? (dados as RegistroHistorico[]) : [];
  } catch {
    // Dado corrompido ou sem acesso: começa com lista vazia
    return [];
  }
}

// Salva o histórico no navegador
function salvarHistorico(lista: RegistroHistorico[]): void {
  try {
    localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista));
  } catch (erro) {
    // Falhar ao salvar o histórico nunca deve atrapalhar o cadastro/exclusão
    console.error("Não foi possível salvar o histórico.", erro);
  }
}

// Acrescenta um registro ao histórico (data/hora atuais + login do usuário logado)
function registrarHistorico(acao: AcaoHistorico, m: Medicamento, motivo?: string): void {
  // Monta o registro
  const registro: RegistroHistorico = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    acao,
    dataHora: new Date().toISOString(),
    usuario: obterUsuarioLogado(),
    nome: m.nome,
    lote: m.lote,
    validade: m.validade,
    quantidade: m.quantidade,
  };
  // O motivo só existe nas exclusões
  if (motivo) registro.motivo = motivo;
  // Lê a lista atual, acrescenta o novo registro e salva
  const lista = lerHistorico();
  lista.push(registro);
  salvarHistorico(lista);
}

// Converte uma data em "AAAA-MM-DD" no horário local (mesmo formato dos campos <input type="date">)
function paraDataLocal(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

// Converte o momento ISO em "09/12/2026 14:32:10"
function formatarDataHora(dataHoraISO: string): string {
  return new Date(dataHoraISO).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
}

// Aplica os filtros (ação, nome, lote e período) e redesenha a tabela do histórico
function aplicarFiltroHistorico(): void {
  // Lê o que o usuário escolheu nos filtros
  const acao = filtroHistTipo.value as FiltroAcaoHistorico;
  const nome = normalizar(filtroHistNome.value.trim());
  const lote = normalizar(filtroHistLote.value.trim());
  const de = filtroHistDe.value; // "AAAA-MM-DD" ou vazio
  const ate = filtroHistAte.value; // "AAAA-MM-DD" ou vazio

  // Lista completa (registros reais + cadastros simulados da API), do mais recente para o mais antigo
  const todos = [...lerHistorico(), ...gerarCadastrosDaApi()].sort((a, b) => b.dataHora.localeCompare(a.dataHora));

  // Mantém só os registros que passam em todos os filtros
  const filtrados = todos.filter((r) => {
    const passaAcao = acao === "todos" || r.acao === acao;
    const passaNome = !nome || normalizar(r.nome).includes(nome);
    const passaLote = !lote || normalizar(r.lote).includes(lote);
    // O período compara apenas o DIA da ação (no horário local do usuário)
    const dia = paraDataLocal(new Date(r.dataHora));
    const passaDe = !de || dia >= de;
    const passaAte = !ate || dia <= ate;
    return passaAcao && passaNome && passaLote && passaDe && passaAte;
  });

  // Atualiza o contador e a tabela
  contagemHistorico.textContent =
    todos.length === 0
      ? "Nenhum registro ainda."
      : `Exibindo ${filtrados.length} de ${todos.length} registro(s).`;
  desenharHistorico(filtrados, todos.length > 0);
}

// Desenha as linhas da tabela do histórico
function desenharHistorico(lista: RegistroHistorico[], existemRegistros: boolean): void {
  // Limpa as linhas antigas
  tabelaHistorico.innerHTML = "";
  // Sem resultados: mostra uma linha informativa
  if (lista.length === 0) {
    const vazia = document.createElement("tr");
    const celula = criarCelula(
      existemRegistros
        ? "Nenhum registro corresponde aos filtros."
        : "Nenhum medicamento foi cadastrado ou excluído ainda.",
    );
    celula.colSpan = 8;
    vazia.appendChild(celula);
    tabelaHistorico.appendChild(vazia);
    return;
  }
  // Uma linha por registro
  lista.forEach((r) => {
    const linha = document.createElement("tr");

    // Coluna Ação com selo colorido (reaproveita as cores: verde = cadastrado, vermelho = excluído)
    const tdAcao = document.createElement("td");
    const selo = document.createElement("span");
    selo.className = r.acao === "cadastrado" ? "selo ok" : "selo vencido";
    selo.textContent = r.acao === "cadastrado" ? "Cadastrado" : "Excluído";
    tdAcao.appendChild(selo);
    linha.appendChild(tdAcao);

    // Data e hora, medicamento, lote, validade e quantidade
    linha.appendChild(criarCelula(formatarDataHora(r.dataHora)));
    const tdNome = criarCelula(r.nome);
    tdNome.title = r.nome;
    tdNome.className = "historico-nome";
    linha.appendChild(tdNome);
    linha.appendChild(criarCelula(r.lote));
    linha.appendChild(criarCelula(formatarData(r.validade)));
    linha.appendChild(criarCelula(String(r.quantidade)));

    // Login do usuário que fez a ação
    const tdUsuario = criarCelula(r.usuario);
    tdUsuario.className = "historico-usuario";
    linha.appendChild(tdUsuario);

    // Motivo (traço nos cadastros)
    const tdMotivo = criarCelula(r.motivo ?? "—");
    tdMotivo.className = "historico-motivo";
    linha.appendChild(tdMotivo);

    tabelaHistorico.appendChild(linha);
  });
}

// Abre o pop-up do histórico (já mostrando os registros)
function abrirHistorico(): void {
  fecharMenusFiltro();
  modalHistorico.classList.add("aberto");
  aplicarFiltroHistorico();
  filtroHistNome.focus();
}

// Fecha o pop-up do histórico e devolve o foco ao botão que o abriu
function fecharHistorico(): void {
  modalHistorico.classList.remove("aberto");
  btnHistorico.focus();
}

// Botão "Histórico" e botão "✕"
btnHistorico.addEventListener("click", abrirHistorico);
btnFecharHistorico.addEventListener("click", fecharHistorico);

// Clicar na área escura fora da caixa também fecha
modalHistorico.addEventListener("click", (evento) => {
  if (evento.target === modalHistorico) fecharHistorico();
});

// Tecla Esc fecha o pop-up do histórico
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && modalHistorico.classList.contains("aberto")) fecharHistorico();
});

// Qualquer mudança nos filtros atualiza a tabela na hora
filtroHistTipo.addEventListener("change", aplicarFiltroHistorico);
filtroHistNome.addEventListener("input", aplicarFiltroHistorico);
filtroHistLote.addEventListener("input", aplicarFiltroHistorico);
filtroHistDe.addEventListener("input", aplicarFiltroHistorico);
filtroHistAte.addEventListener("input", aplicarFiltroHistorico);

// Atalhos de período: "Hoje" (0), "7 dias" e "30 dias" preenchem os campos De e Até
document.querySelectorAll<HTMLButtonElement>("[data-periodo-dias]").forEach((botao) => {
  botao.addEventListener("click", () => {
    const dias = Number(botao.dataset.periodoDias);
    const hoje = new Date();
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - dias);
    filtroHistDe.value = paraDataLocal(inicio);
    filtroHistAte.value = paraDataLocal(hoje);
    aplicarFiltroHistorico();
  });
});

// Botão "Limpar filtros"
btnLimparHistorico.addEventListener("click", () => {
  filtroHistTipo.value = "todos";
  filtroHistNome.value = "";
  filtroHistLote.value = "";
  filtroHistDe.value = "";
  filtroHistAte.value = "";
  aplicarFiltroHistorico();
});

// ---------- Início ----------
// Cabeçalho da tabela fixo durante a rolagem
fixarCabecalho();

// Ao abrir a página, carrega a lista de medicamentos da API
carregarCatalogo();

// Torna este arquivo um módulo (cada página tem seu próprio escopo; use type="module" no HTML)
export {};