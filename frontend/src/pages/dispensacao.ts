// ============================================================
// dispensacao.ts - Página "Dispensação de Fármacos" (FarmaHosp)
// Responsável por: listar só os medicamentos DENTRO DA VALIDADE,
// montar a prescrição (vários medicamentos + quantidades), calcular
// o total, mostrar a tela de check-in e registrar a dispensação.
// ============================================================

// Endereços da API (back-end)
const API_BASE: string = "https://farmahosp-bh74.onrender.com";
const API_MEDICAMENTOS: string = `${API_BASE}/medicamentos`;
const API_DISPENSACOES: string = `${API_BASE}/dispensacoes`;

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

// Uma linha da prescrição (um medicamento escolhido na vitrine)
interface ItemCarrinho {
  uid: number; // identificador da linha na tela
  medicamentoId: number;
  quantidade: number;
}

// Linha já validada, usada no check-in e no envio
interface LinhaResumo {
  medicamento: Medicamento;
  quantidade: number;
  subtotal: number;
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

// Remove acentos e maiúsculas (para a busca)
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

const campoBuscaVitrine = obter<HTMLInputElement>("busca-vitrine");
const avisoVitrine = obter<HTMLElement>("aviso-vitrine");
const grade = obter<HTMLElement>("grade-medicamentos");

const campoSetor = obter<HTMLSelectElement>("setor");
const campoLeito = obter<HTMLInputElement>("leito");
const listaCarrinho = obter<HTMLElement>("lista-carrinho");
const totalEl = obter<HTMLElement>("total");
const mensagem = obter<HTMLElement>("mensagem");
const btnFinalizar = obter<HTMLButtonElement>("btn-finalizar");
const btnLimpar = obter<HTMLButtonElement>("btn-limpar");

// Tela de check-in
const modal = obter<HTMLElement>("modal-checkin");
const checkinSetor = obter<HTMLElement>("checkin-setor");
const checkinLeito = obter<HTMLElement>("checkin-leito");
const checkinItens = obter<HTMLElement>("checkin-itens");
const checkinTotal = obter<HTMLElement>("checkin-total");
const checkinErro = obter<HTMLElement>("checkin-erro");
const checkinVoltar = obter<HTMLButtonElement>("checkin-voltar");
const checkinConfirmar = obter<HTMLButtonElement>("checkin-confirmar");

// ---------- Estado da página ----------

// Medicamentos que podem ser dispensados (dentro da validade e com saldo)
let disponiveis: Medicamento[] = [];

// Prescrição em montagem
let carrinho: ItemCarrinho[] = [];
let proximoUid: number = 1;

// Linhas e dados congelados para o check-in aberto no momento
let resumoAtual: { linhas: LinhaResumo[]; leito: string; setor: string; total: number } | null = null;

// Evita enviar a mesma dispensação duas vezes
let enviando: boolean = false;

// ---------- Mensagens ----------

let temporizadorMensagem: number = 0;

// Mostra uma mensagem de sucesso ou de erro por alguns segundos
function mostrarMensagem(texto: string, erro: boolean = false): void {
  window.clearTimeout(temporizadorMensagem);
  mensagem.textContent = texto;
  mensagem.className = erro ? "mensagem erro" : "mensagem sucesso";
  temporizadorMensagem = window.setTimeout(
    () => {
      mensagem.textContent = "";
      mensagem.className = "mensagem";
    },
    erro ? 6000 : 5000,
  );
}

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
  const lista = termo ? disponiveis.filter((m) => normalizar(`${m.nome} ${m.lote}`).includes(termo)) : disponiveis;

  if (lista.length === 0) {
    avisoVitrine.textContent = termo ? "Nenhum medicamento encontrado." : "Nenhum medicamento disponível no momento.";
    return;
  }
  avisoVitrine.textContent = "";

  lista.forEach((m) => {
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

// Cartão da vitrine: adiciona 1 unidade (ou soma 1 se já estiver na prescrição)
function adicionarDaVitrine(m: Medicamento): void {
  const existente = carrinho.find((item) => item.medicamentoId === m.id);
  if (existente) {
    if (existente.quantidade >= m.estoque) {
      mostrarMensagem(`Saldo máximo de ${m.nome}: ${m.estoque}.`, true);
      return;
    }
    existente.quantidade += 1;
  } else {
    carrinho.push({ uid: proximoUid++, medicamentoId: m.id, quantidade: 1 });
  }
  desenharCarrinho();
}

// Desenha a lista "Medicamentos Selecionados"
function desenharCarrinho(): void {
  listaCarrinho.innerHTML = "";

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

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "disp-item__remover";
    remover.textContent = "✕";
    remover.setAttribute("aria-label", `Remover ${medicamento.nome} da prescrição`);
    remover.addEventListener("click", () => {
      carrinho = carrinho.filter((outro) => outro.uid !== item.uid);
      desenharCarrinho();
    });

    topo.append(info, remover);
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

// Zera a prescrição, o setor e o leito
function limparTudo(): void {
  carrinho = [];
  campoSetor.value = "";
  campoLeito.value = "";
  desenharCarrinho();
}

btnLimpar.addEventListener("click", () => {
  limparTudo();
  mostrarMensagem("Prescrição limpa.");
});

// ---------- 3) Validação e tela de check-in ----------

// Confere tudo antes de abrir o check-in. Devolve o resumo ou uma mensagem de erro.
function validarPrescricao():
  | { erro: string }
  | { linhas: LinhaResumo[]; leito: string; setor: string; total: number } {
  const setor = SETORES[campoSetor.value];
  if (!setor) return { erro: "Selecione o setor." };

  const numeroLeito = Number(campoLeito.value);
  if (!Number.isInteger(numeroLeito) || numeroLeito < LEITO_MIN || numeroLeito > LEITO_MAX) {
    return { erro: `Informe um leito de ${LEITO_MIN} a ${LEITO_MAX}.` };
  }

  if (carrinho.length === 0) return { erro: "Selecione ao menos um medicamento na lista de disponíveis." };

  const linhas: LinhaResumo[] = [];
  for (const item of carrinho) {
    const m = buscarDisponivel(item.medicamentoId);
    if (!m) return { erro: "Um dos medicamentos selecionados não está mais disponível. Remova-o e tente novamente." };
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
  return { linhas, leito, setor: setor.nome, total };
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

// Fecha o check-in sem finalizar (a prescrição continua como estava)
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
  enviando = true;
  checkinConfirmar.disabled = true;
  checkinVoltar.disabled = true;
  checkinConfirmar.textContent = "Registrando...";
  checkinErro.textContent = "";

  const { linhas, leito, total } = resumoAtual;

  try {
    const resposta = await fetch(API_DISPENSACOES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leito,
        valor_total: total,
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

    // Sucesso: fecha o check-in, limpa a prescrição e atualiza os saldos
    enviando = false;
    modal.classList.remove("aberto");
    resumoAtual = null;
    limparTudo();
    mostrarMensagem(`Dispensação registrada para ${leito}. Ela já está no Histórico.`);
    await carregarMedicamentos();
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

// Ao abrir a página, carrega só os medicamentos válidos
desenharCarrinho();
carregarMedicamentos();

// Torna este arquivo um módulo (cada página tem seu próprio escopo)
export {};