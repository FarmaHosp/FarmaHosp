// ============================================================
// catalogo.ts - Página "Catálogo de Fármacos" (FarmaHosp)
// Responsável por: consumir a API (ou dados mockados em memória),
// listar os medicamentos, espelhar os campos no frasco,
// animar o cadastro e excluir com motivo.
// ============================================================

// Alterna entre dados mockados em memória (true) e a API real (false)
const USAR_MOCK: boolean = true;

// Endereço da API de medicamentos (ajuste a porta/rota conforme o seu back-end)
const API_URL: string = "http://localhost:3000/api/medicamentos";

// Quantidade máxima de frascos exibidos na prateleira
const MAX_PRATELEIRA: number = 8;

// Quantos dias antes do vencimento o frasco recebe o selo de alerta
const DIAS_ALERTA: number = 30;

// Texto exibido para cada tipo de medicamento (a chave é o value do <select>)
const NOMES_TIPO: Record<string, string> = { referencia: "Referência", generico: "Genérico", similar: "Similar" };

// Situação possível de um lote (os nomes são as classes do CSS: .ok, .alerta, .vencido)
type Situacao = "ok" | "alerta" | "vencido";

// Modelo de um medicamento (os nomes dos campos devem ser iguais aos retornados pela API)
interface Medicamento {
  id?: number; // Identificador gerado pelo banco
  tipo: string; // referencia, generico ou similar
  nome: string; // Nome comercial
  principio_ativo: string; // Princípio ativo
  lote: string; // Código do lote
  validade: string; // Data de validade (AAAA-MM-DD)
  preco_unitario: number; // Preço de cada unidade
  quantidade: number; // Saldo em estoque
}

// Array inicial de medicamentos para testes locais no front-end
const medicamentosMock: Medicamento[] = [
  {
    id: 1,
    tipo: "referencia",
    nome: "Tylenol 750mg",
    principio_ativo: "Paracetamol",
    lote: "L2025A",
    validade: "2027-08-15",
    preco_unitario: 24.9,
    quantidade: 120,
  },
  {
    id: 2,
    tipo: "generico",
    nome: "Dipirona 500mg",
    principio_ativo: "Dipirona monoidratada",
    lote: "D8841B",
    validade: "2026-12-20",
    preco_unitario: 11.5,
    quantidade: 45,
  },
  {
    id: 3,
    tipo: "similar",
    nome: "Amoxil 500mg",
    principio_ativo: "Amoxicilina tri-hidratada",
    lote: "AM309C",
    validade: "2026-04-10",
    preco_unitario: 38.0,
    quantidade: 18,
  },
  {
    id: 4,
    tipo: "generico",
    nome: "Losartana 50mg",
    principio_ativo: "Losartana potássica",
    lote: "LS772D",
    validade: "2028-02-28",
    preco_unitario: 15.75,
    quantidade: 200,
  },
  {
    id: 5,
    tipo: "referencia",
    nome: "Omeprazol 20mg",
    principio_ativo: "Omeprazol",
    lote: "OM104E",
    validade: "2026-12-28",
    preco_unitario: 19.3,
    quantidade: 60,
  },
];

// Cópia mutável usada durante a sessão de testes em memória
let estoqueMock: Medicamento[] = medicamentosMock.map((m) => ({ ...m }));

// Controla o próximo ID gerado ao cadastrar no mock
let proximoIdMock: number =
  estoqueMock.reduce((maior, item) => Math.max(maior, item.id ?? 0), 0) + 1;

// Busca um elemento pelo id e avisa com clareza se ele não existir no HTML
function obter<T extends HTMLElement>(id: string): T {
  // Procura o elemento no documento
  const elemento = document.getElementById(id);
  // Se não encontrar, lança um erro com o nome do id (aparece no Console do navegador)
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no HTML.`);
  // Devolve o elemento com o tipo correto
  return elemento as T;
}

// ---------- Referências aos elementos da tela (ids do seu index/catalogo.html) ----------

// Aviso de sucesso ou erro
const mensagem = obter<HTMLElement>("mensagem");

// Formulário e campos
const formulario = obter<HTMLFormElement>("form-lote");
const campoTipo = obter<HTMLSelectElement>("tipo-medicamento");
const campoNome = obter<HTMLInputElement>("nome-medicamento");
const campoPrincipio = obter<HTMLInputElement>("principio-ativo");
const campoLote = obter<HTMLInputElement>("lote");
const campoValidade = obter<HTMLInputElement>("validade");
const campoPreco = obter<HTMLInputElement>("preco-unitario");
const campoQuantidade = obter<HTMLInputElement>("quantidade");

// Corpo da tabela
const tabela = obter<HTMLTableSectionElement>("tabela-estoque");

// Frasco grande e seus textos
const frasco = obter<HTMLElement>("frasco");
const rotuloNome = obter<HTMLElement>("rotulo-nome");
const rotuloLote = obter<HTMLElement>("rotulo-lote");
const rotuloValidade = obter<HTMLElement>("rotulo-validade");
const rotuloTipo = obter<HTMLElement>("rotulo-tipo");
const contador = obter<HTMLElement>("contador");

// Prateleira onde ficam os frascos pequenos
const prateleira = obter<HTMLElement>("frascos-prateleira");

// Pop-up de exclusão
const modal = obter<HTMLElement>("modal");
const modalTexto = obter<HTMLElement>("modal-texto");
const modalMotivo = obter<HTMLTextAreaElement>("modal-motivo");
const modalErro = obter<HTMLElement>("modal-erro");
const modalCancelar = obter<HTMLButtonElement>("modal-cancelar");
const modalConfirmar = obter<HTMLButtonElement>("modal-confirmar");

// Medicamento que está aguardando confirmação de exclusão (null = nenhum)
let medicamentoParaExcluir: Medicamento | null = null;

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


// Mostra uma mensagem de sucesso ou erro na tela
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

// Tipo escolhido -> faixa azul do rótulo (sem tipo escolhido, mostra o nome do sistema)
function atualizarFaixaTipo(): void {
  // Procura o texto do tipo; se não houver, usa FARMAHOSP
  rotuloTipo.textContent = NOMES_TIPO[campoTipo.value] ?? "FARMAHOSP";
}

// Ao trocar o tipo, atualiza a faixa
campoTipo.addEventListener("change", atualizarFaixaTipo);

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

// ---------- 3) Prateleira ----------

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

// Desenha os últimos frascos cadastrados; o último pode receber a animação de entrada
function desenharPrateleira(lista: Medicamento[], animarUltimo: boolean): void {
  // Limpa a prateleira
  prateleira.innerHTML = "";
  // Pega só os mais recentes
  const recentes = lista.slice(-MAX_PRATELEIRA);
  // Cria um frasco para cada medicamento
  recentes.forEach((m, i) => {
    // Só o último da lista anima, e apenas se foi pedido
    prateleira.appendChild(criarMini(m, animarUltimo && i === recentes.length - 1));
  });
}

// Faz o frasco grande cair até a prateleira; a Promise termina junto com a animação
function guardarFrasco(): Promise<void> {
  // Posições do frasco grande e da prateleira na tela
  const origem = frasco.getBoundingClientRect();
  const alvo = prateleira.getBoundingClientRect();
  // Distância vertical entre a base do frasco e a base da prateleira (onde os frascos pequenos se apoiam)
  const queda = alvo.bottom - origem.bottom;
  // Entrega a distância ao CSS pela variável --queda
  frasco.style.setProperty("--queda", `${queda}px`);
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

// ---------- 4) Comunicação com a API (ou Mock em memória) ----------

// Pequeno atraso artificial para simular latência de rede durante os testes
function simularLatencia(ms: number = 250): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Lista todos os medicamentos (GET)
async function buscarMedicamentos(): Promise<Medicamento[]> {
  if (USAR_MOCK) {
    await simularLatencia(150);
    return estoqueMock.map((m) => ({ ...m }));
  }

  // Faz a requisição
  const resposta = await fetch(API_URL);
  // Interrompe se o servidor respondeu com erro
  if (!resposta.ok) throw new Error(`Falha ao listar (status ${resposta.status}).`);
  // Converte o JSON em lista
  return (await resposta.json()) as Medicamento[];
}

// Cadastra um novo medicamento (POST)
async function enviarMedicamento(dados: Medicamento): Promise<void> {
  if (USAR_MOCK) {
    await simularLatencia(300);
    estoqueMock.push({
      ...dados,
      id: proximoIdMock++,
    });
    return;
  }

  // Envia os dados em JSON
  const resposta = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
  // Interrompe se houve erro
  if (!resposta.ok) throw new Error(`Falha ao cadastrar (status ${resposta.status}).`);
}

// Exclui um medicamento informando o motivo (DELETE)
async function excluirMedicamento(id: number, motivo: string): Promise<void> {
  if (USAR_MOCK) {
    await simularLatencia(250);
    console.info(`[MOCK DELETE] Medicamento id=${id} excluído. Motivo: "${motivo}"`);
    estoqueMock = estoqueMock.filter((item) => item.id !== id);
    return;
  }

  // Envia o motivo no corpo da requisição
  const resposta = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motivo }),
  });
  // Interrompe se houve erro
  if (!resposta.ok) throw new Error(`Falha ao excluir (status ${resposta.status}).`);
}

// ---------- 5) Tabela ----------

// Cria uma célula de texto simples
function criarCelula(texto: string): HTMLTableCellElement {
  // Cria o <td>
  const td = document.createElement("td");
  // Escreve o texto de forma segura
  td.textContent = texto;
  // Devolve a célula
  return td;
}

// Desenha a tabela (Medicamento, Lote, Validade, Preço Unitário, Saldo, Situação, Excluir)
function desenharTabela(lista: Medicamento[]): void {
  // Limpa as linhas antigas
  tabela.innerHTML = "";
  // Sem dados: mostra uma linha informativa
  if (lista.length === 0) {
    const vazia = document.createElement("tr");
    const celula = criarCelula("Nenhum medicamento cadastrado.");
    celula.colSpan = 7;
    vazia.appendChild(celula);
    tabela.appendChild(vazia);
    return;
  }
  // Cria uma linha por medicamento
  lista.forEach((m) => {
    // Linha
    const linha = document.createElement("tr");
    // Colunas de texto
    // Coluna Medicamento: o nome e, logo abaixo, o princípio ativo em letra menor
    const tdNome = document.createElement("td");
    tdNome.textContent = m.nome;
    if (m.principio_ativo) {
      // <div> é um bloco: sempre fica embaixo do nome, mesmo que o CSS não carregue
      const principio = document.createElement("div");
      principio.className = "principio-ativo";
      principio.textContent = m.principio_ativo;
      tdNome.appendChild(principio);
    }
    linha.appendChild(tdNome);
    // Colunas Lote e Validade, seguidas do Preço Unitário (à direita da validade)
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
    // Atualiza a tabela
    desenharTabela(lista);
    // Atualiza a prateleira
    desenharPrateleira(lista, animarUltimo);
  } catch (erro) {
    // Avisa o usuário e registra o detalhe no console
    mostrarMensagem("Não foi possível carregar o catálogo. Verifique se a API está em execução.", true);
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
  // O motivo é obrigatório
  const motivo = modalMotivo.value.trim();
  if (!motivo) {
    modalErro.textContent = "Informe o motivo da exclusão.";
    return;
  }
  try {
    // Envia a exclusão com o motivo
    await excluirMedicamento(medicamentoParaExcluir.id, motivo);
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

// ---------- 7) Cadastro (botão "Cadastrar lote") ----------

// Devolve o frasco grande e o formulário ao estado inicial
function limparTudo(): void {
  // Zera os campos
  formulario.reset();
  // Restaura os textos do rótulo
  rotuloNome.textContent = "Nome do medicamento";
  rotuloLote.textContent = "—";
  rotuloValidade.textContent = "--/--/----";
  // A faixa azul volta ao nome do sistema
  atualizarFaixaTipo();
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
    tipo: campoTipo.value,
    nome: campoNome.value.trim(),
    principio_ativo: campoPrincipio.value.trim(),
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
    // Para o balanço
    frasco.classList.remove("girando");
    // Anima o frasco caindo na prateleira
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

// ---------- Início ----------

// Ao abrir a página, carrega a lista de medicamentos da API (ou do mock)
carregarCatalogo();

// Torna este arquivo um módulo (cada página tem seu próprio escopo; use type="module" no HTML)
export {};