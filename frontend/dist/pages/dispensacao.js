// ============================================================
// dispensacao.ts - Página "Dispensação de Fármacos" (FarmaHosp)
// Fluxo:
//   1) Ao abrir, mostra as PRESCRIÇÕES recebidas na fila (a mais antiga primeiro).
//      Se algum medicamento da prescrição estiver em falta (ou só tiver lotes vencidos),
//      o card fica amarelo com um ícone de alerta no canto superior direito.
//   2) Ao clicar numa prescrição, abre a tela de dispensação com setor, leito, paciente
//      e medicamentos EXATAMENTE como vieram da prescrição recebida (nada pode ser alterado).
//      A lista "Medicamentos Disponíveis" serve só para consulta do estoque.
//   3) Check-in -> associa ao usuário logado -> registra a dispensação -> a prescrição sai da fila.
// ============================================================
// As prescrições vêm do módulo compartilhado (o mesmo usado pela página Início)
import { CHAVE_PRESCRICOES, buscarPrescricoes, ordenarPorPrioridade, removerPrescricao, tempoRelativo, } from "./prescricoes.js";
// Endereços da API (back-end)
const API_BASE = "https://farmahosp-bh74.onrender.com";
const API_MEDICAMENTOS = `${API_BASE}/medicamentos`;
const API_DISPENSACOES = `${API_BASE}/dispensacoes`;
// Chave local para espelhar as dispensações registradas com o usuário logado
const CHAVE_HISTORICO_DISPENSACOES = "farmahosp_historico_dispensacoes";
const USAR_USUARIO_TESTE = true;
const USUARIO_LOGADO_TESTE = {
    funcionario_id: 2,
    nome: "Carlos Eduardo Mendes",
    matricula: "FARM002",
    email: "carlos.mendes@farmahosp.com.br",
    status: "Ativo",
};
function obterUsuarioLogado() {
    if (USAR_USUARIO_TESTE) {
        return { ...USUARIO_LOGADO_TESTE };
    }
    // TODO: Substituir pela leitura real da sessão quando integrar o login definitivo
    const bruto = window.localStorage.getItem("farmahosp_usuario_logado") ??
        window.sessionStorage.getItem("farmahosp_usuario_logado");
    if (!bruto)
        return null;
    try {
        const parsed = JSON.parse(bruto);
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
    }
    catch {
        return null;
    }
}
// ============================================================================
// [FIM DO BLOCO DE TESTE — USUÁRIO LOGADO SIMULADO]
// ============================================================================
// Quantos dias antes do vencimento o lote recebe o selo "Vence em breve"
const DIAS_ALERTA = 30;
// Limites do campo "Leito" (iguais aos do dispensacao.html)
const LEITO_MIN = 1;
const LEITO_MAX = 5;
// Setores aceitos, indexados direto pelo setor da prescrição ("UTI" / "Enfermaria").
// O prefixo forma o leito (ex.: UTI-03)
const SETORES = {
    Enfermaria: { nome: "Enfermaria", prefixo: "ENF" },
    UTI: { nome: "UTI", prefixo: "UTI" },
};
const TEXTO_SITUACAO = {
    ok: "Válido",
    alerta: "Vence em breve",
    vencido: "Vencido",
};
// ---------- Funções de apoio ----------
// Busca um elemento pelo id e avisa com clareza se ele não existir no HTML
function obter(id) {
    const elemento = document.getElementById(id);
    if (!elemento)
        throw new Error(`Elemento #${id} não encontrado no HTML.`);
    return elemento;
}
// "2027-05-31T00:00:00.000Z" -> "31/05/2027"
function formatarData(dataISO) {
    const [ano, mes, dia] = dataISO.slice(0, 10).split("-");
    return `${dia}/${mes}/${ano}`;
}
// 24.9 -> "R$ 24,90"
function formatarPreco(valor) {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
// Remove do nome a forma farmacêutica, o volume da embalagem e a via "IV"
// "Dipirona Sódica 500mg/mL Ampola 2mL" -> "Dipirona Sódica 500mg/mL"
function limparNome(nome) {
    return nome
        .replace(/\s+(?:frasco-ampola|frasco|ampola|bolsa|seringa|c[aá]psula|comprimido)(?:\s+\d+(?:,\d+)?\s?ml)?(?=\s|$)/gi, "")
        .replace(/\s+IV(?=\s|$)/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();
}
// Remove acentos e maiúsculas (para a busca e para comparar nomes)
function normalizar(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
// Descobre se o lote está válido, perto de vencer ou vencido
function calcularSituacao(dataISO) {
    const [ano, mes, dia] = dataISO.slice(0, 10).split("-").map(Number);
    const validade = new Date(ano, mes - 1, dia);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const dias = Math.round((validade.getTime() - hoje.getTime()) / 86400000);
    if (dias < 0)
        return "vencido";
    if (dias <= DIAS_ALERTA)
        return "alerta";
    return "ok";
}
// Multiplica preço por quantidade em centavos (evita erros de ponto flutuante)
function calcularSubtotal(preco, quantidade) {
    return (Math.round(preco * 100) * quantidade) / 100;
}
// Grava o registro da dispensação associado ao usuário logado no histórico local
function registrarNoHistorico(resumo, prescricaoId) {
    const novoRegistro = {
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
        const listaAtual = bruto ? JSON.parse(bruto) : [];
        const historico = Array.isArray(listaAtual) ? listaAtual : [];
        historico.unshift(novoRegistro);
        window.localStorage.setItem(CHAVE_HISTORICO_DISPENSACOES, JSON.stringify(historico));
    }
    catch (erro) {
        console.warn("Não foi possível salvar o registro no histórico local:", erro);
    }
}
// ---------- Referências aos elementos da tela ----------
// Tela 1: fila de prescrições recebidas
const telaPrescricoes = obter("tela-comandas");
const gradePrescricoes = obter("grade-comandas");
const contadorPrescricoes = obter("comandas-contador");
const avisoPrescricoesFila = obter("aviso-comandas");
const mensagemPrescricoes = obter("mensagem-comandas");
// Tela 2: dispensação
const telaDispensar = obter("tela-dispensar");
const campoBuscaVitrine = obter("busca-vitrine");
const avisoVitrine = obter("aviso-vitrine");
const grade = obter("grade-medicamentos");
const btnVoltarPrescricoes = obter("btn-voltar-comandas");
const origemPrescricao = obter("prescricao-origem");
// O Setor é um campo de texto somente leitura (igual a Leito e Paciente)
const campoSetor = obter("setor");
const campoLeito = obter("leito");
const campoPaciente = obter("paciente");
const avisoPrescricao = obter("aviso-prescricao");
const listaCarrinho = obter("lista-carrinho");
const totalEl = obter("total");
const mensagem = obter("mensagem");
const btnFinalizar = obter("btn-finalizar");
// Tela de check-in
const modal = obter("modal-checkin");
const checkinSetor = obter("checkin-setor");
const checkinLeito = obter("checkin-leito");
const checkinPaciente = obter("checkin-paciente");
const checkinItens = obter("checkin-itens");
const checkinTotal = obter("checkin-total");
const checkinErro = obter("checkin-erro");
const checkinVoltar = obter("checkin-voltar");
const checkinConfirmar = obter("checkin-confirmar");
// Campo de conferência do usuário responsável dentro do resumo do check-in
const resumoCheckinDl = modal.querySelector(".disp-resumo");
let checkinResponsavel = null;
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
let disponiveis = [];
// NOVO: vira true quando a lista de medicamentos chegou da API.
// Enquanto for false, os cards não mostram alerta (senão todos pareceriam "em falta" durante o carregamento)
let medicamentosCarregados = false;
// Prescrições recebidas e a que está aberta no momento
let prescricoes = [];
let prescricaoAtual = null;
// Itens da dispensação (sempre os medicamentos da prescrição aberta)
let carrinho = [];
// Dados congelados para o check-in aberto no momento
let resumoAtual = null;
// Evita enviar a mesma dispensação duas vezes
let enviando = false;
// Prescrição que veio destacada do Início (?prescricao=ID)
const idDestacado = Number(new URLSearchParams(window.location.search).get("prescricao")) || null;
// ---------- Mensagens ----------
let temporizadorMensagem = 0;
// Mostra uma mensagem de sucesso ou de erro por alguns segundos (nas duas telas)
function mostrarMensagem(texto, erro = false) {
    window.clearTimeout(temporizadorMensagem);
    const classe = erro ? "mensagem erro" : "mensagem sucesso";
    mensagem.textContent = texto;
    mensagem.className = classe;
    mensagemPrescricoes.textContent = texto;
    mensagemPrescricoes.className = classe;
    temporizadorMensagem = window.setTimeout(() => {
        mensagem.textContent = "";
        mensagem.className = "mensagem";
        mensagemPrescricoes.textContent = "";
        mensagemPrescricoes.className = "mensagem";
    }, erro ? 6000 : 5000);
}
// ============================================================
// TELA 1 - PRESCRIÇÕES RECEBIDAS
// ============================================================
// NOVO: devolve os medicamentos da prescrição que NÃO têm nenhum lote válido (dentro da validade e com saldo).
// Isso cobre tanto o medicamento em falta quanto o que só tem lotes vencidos.
// A comparação de nomes é a mesma usada para montar a dispensação.
function medicamentosSemEstoque(p) {
    return p.medicamentos.filter((nomePrescrito) => {
        const chave = normalizar(nomePrescrito);
        return !disponiveis.some((m) => normalizar(m.nome) === chave);
    });
}
// NOVO: cria o ícone de alerta (⚠) do canto superior direito do card
function criarIconeAlerta(faltantes) {
    const texto = `Sem lote válido em estoque: ${faltantes.join("; ")}`;
    const icone = document.createElement("span");
    icone.className = "comanda__alerta";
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
function desenharPrescricoes() {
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
        if (p.id === idDestacado)
            cartaoPrescricao.classList.add("comanda--destaque");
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
        // NOVO: se algum medicamento está em falta (ou só tem lote vencido), o card fica amarelo e ganha o ícone de alerta
        const faltantes = medicamentosCarregados ? medicamentosSemEstoque(p) : [];
        if (faltantes.length > 0) {
            cartaoPrescricao.classList.add("comanda--alerta");
            cartaoPrescricao.appendChild(criarIconeAlerta(faltantes));
        }
        cartaoPrescricao.addEventListener("click", () => void abrirDispensacao(p));
        gradePrescricoes.appendChild(cartaoPrescricao);
    });
    // Se o usuário veio de um card do Início, rola até a prescrição dele
    gradePrescricoes.querySelector(".comanda--destaque")?.scrollIntoView({ block: "center" });
}
// Busca as prescrições (exemplo ou API) e redesenha a fila
async function recarregarPrescricoes() {
    try {
        prescricoes = await buscarPrescricoes();
    }
    catch (erro) {
        avisoPrescricoesFila.textContent = "Não foi possível carregar as prescrições.";
        console.error(erro);
        return;
    }
    // Não mexe na tela se o usuário já está dispensando uma prescrição
    if (!prescricaoAtual)
        desenharPrescricoes();
}
// ============================================================
// TELA 2 - DISPENSAÇÃO
// ============================================================
// ---------- 1) Medicamentos disponíveis (só dentro da validade) ----------
// Converte o item da API para o modelo da tela
function deAPI(m) {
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
function filtrarDisponiveis(lista) {
    const vistos = new Set();
    return lista
        .slice()
        .sort((a, b) => a.id - b.id)
        .map(deAPI)
        .filter((m) => calcularSituacao(m.validade) !== "vencido" && m.estoque > 0)
        .filter((m) => {
        const chave = `${m.nome}|${m.lote}|${m.validade.slice(0, 10)}`;
        if (vistos.has(chave))
            return false;
        vistos.add(chave);
        return true;
    })
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
// Busca os medicamentos na API e atualiza a vitrine, a prescrição e os alertas da fila
async function carregarMedicamentos() {
    avisoVitrine.textContent = "Carregando medicamentos... (o servidor pode levar alguns segundos para acordar)";
    try {
        const resposta = await fetch(API_MEDICAMENTOS);
        if (!resposta.ok)
            throw new Error(`Falha ao listar (status ${resposta.status}).`);
        const dados = (await resposta.json());
        disponiveis = filtrarDisponiveis(dados);
        medicamentosCarregados = true; // NOVO: agora os alertas da fila já podem ser calculados
        avisoVitrine.textContent = "";
        // Remove da prescrição qualquer item que deixou de estar disponível
        carrinho = carrinho.filter((item) => disponiveis.some((m) => m.id === item.medicamentoId));
        desenharVitrine();
        desenharCarrinho();
        // NOVO: redesenha a fila (se ela estiver na tela) para mostrar/atualizar os cards amarelos
        if (!prescricaoAtual)
            desenharPrescricoes();
    }
    catch (erro) {
        avisoVitrine.textContent = "Não foi possível carregar os medicamentos. Verifique a conexão e recarregue a página.";
        console.error(erro);
    }
}
// Desenha os cartões da vitrine (respeitando o texto da busca).
// Os cartões são só informativos: não têm botão "Adicionar".
function desenharVitrine() {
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
}
campoBuscaVitrine.addEventListener("input", desenharVitrine);
// ---------- 2) Prescrição (carrinho) ----------
// Procura um medicamento disponível pelo id
function buscarDisponivel(id) {
    return id === null ? undefined : disponiveis.find((m) => m.id === id);
}
// Soma de todos os subtotais da prescrição
function calcularTotal() {
    return carrinho.reduce((soma, item) => {
        const m = buscarDisponivel(item.medicamentoId);
        return m && item.quantidade > 0 ? soma + calcularSubtotal(m.preco, item.quantidade) : soma;
    }, 0);
}
// Atualiza o "Total" da prescrição
function atualizarTotal() {
    totalEl.textContent = formatarPreco(calcularTotal());
}
// Monta os itens da dispensação a partir dos medicamentos da prescrição recebida (1 unidade de cada).
// Para cada nome prescrito procura o lote disponível com a validade MAIS PRÓXIMA (sai primeiro quem vence antes).
function montarItensPrescritos() {
    carrinho = [];
    if (!prescricaoAtual)
        return;
    prescricaoAtual.medicamentos.forEach((nomePrescrito) => {
        const chave = normalizar(nomePrescrito);
        const candidatosValidos = disponiveis
            .filter((m) => normalizar(m.nome) === chave)
            .sort((a, b) => a.validade.localeCompare(b.validade));
        const escolhido = candidatosValidos[0];
        // Sem lote disponível, ou nome repetido na prescrição: não cria linha (o aviso mostra o que faltou)
        if (!escolhido || carrinho.some((item) => item.medicamentoId === escolhido.id))
            return;
        carrinho.push({ medicamentoId: escolhido.id, quantidade: 1 });
    });
}
// Nomes prescritos que NÃO estão na dispensação (sem estoque válido)
function nomesFaltantes() {
    if (!prescricaoAtual)
        return [];
    return prescricaoAtual.medicamentos.filter((nomePrescrito) => {
        const chave = normalizar(nomePrescrito);
        return !carrinho.some((item) => {
            const m = buscarDisponivel(item.medicamentoId);
            return m !== undefined && normalizar(m.nome) === chave;
        });
    });
}
// Mostra, dentro da prescrição, o aviso do que está faltando
function atualizarAvisoPrescricao() {
    const faltantes = nomesFaltantes();
    avisoPrescricao.textContent =
        faltantes.length > 0 ? `Sem lote válido em estoque para: ${faltantes.join("; ")}. Não é possível finalizar sem eles.` : "";
}
// Desenha a lista "Medicamentos Selecionados".
// A quantidade é só um texto: não dá para alterar, nem remover ou adicionar medicamentos.
function desenharCarrinho() {
    listaCarrinho.innerHTML = "";
    atualizarAvisoPrescricao();
    // Nenhum medicamento da prescrição com estoque válido
    if (carrinho.length === 0) {
        const vazio = document.createElement("li");
        vazio.className = "vazio";
        vazio.textContent = prescricaoAtual
            ? "Nenhum medicamento da prescrição tem lote válido em estoque."
            : "Abra uma prescrição para ver os medicamentos.";
        listaCarrinho.appendChild(vazio);
        atualizarTotal();
        return;
    }
    carrinho.forEach((item) => {
        const medicamento = buscarDisponivel(item.medicamentoId);
        if (!medicamento)
            return;
        const linha = document.createElement("li");
        linha.className = "disp-item";
        // --- Topo: nome, lote/validade e selo "Prescrito" ---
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
        const tag = document.createElement("span");
        tag.className = "disp-item__tag";
        tag.textContent = "Prescrito";
        info.appendChild(tag);
        topo.appendChild(info);
        linha.appendChild(topo);
        // --- Base: quantidade (fixa), preço unitário e subtotal ---
        const base = document.createElement("div");
        base.className = "disp-item__base";
        const rotuloQtd = document.createElement("span");
        rotuloQtd.className = "disp-item__qtd";
        rotuloQtd.append("Qtd. ");
        const qtd = document.createElement("strong");
        qtd.textContent = String(item.quantidade);
        rotuloQtd.appendChild(qtd);
        const unitario = document.createElement("span");
        unitario.className = "disp-item__unitario";
        unitario.textContent = `× ${formatarPreco(medicamento.preco)}`;
        const subtotal = document.createElement("strong");
        subtotal.className = "disp-item__subtotal";
        subtotal.textContent = formatarPreco(calcularSubtotal(medicamento.preco, item.quantidade));
        base.append(rotuloQtd, unitario, subtotal);
        linha.appendChild(base);
        listaCarrinho.appendChild(linha);
    });
    atualizarTotal();
}
// ---------- Abrir e fechar a tela de dispensação ----------
// Abre a dispensação de uma prescrição: setor, leito, paciente e medicamentos vêm da prescrição
async function abrirDispensacao(p) {
    // Garante que a lista de medicamentos disponíveis já chegou (para achar os lotes prescritos)
    await carregamentoInicial;
    prescricaoAtual = p;
    campoSetor.value = p.setor; // mostra "UTI" ou "Enfermaria" direto no campo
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
function fecharDispensacao() {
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
// ---------- 3) Validação e tela de check-in ----------
// Confere tudo antes de abrir o check-in. Devolve o resumo ou uma mensagem de erro.
function validarPrescricao() {
    const usuario = obterUsuarioLogado();
    if (!usuario) {
        return { erro: "Nenhum usuário logado encontrado. Faça login para finalizar a dispensação." };
    }
    if (!prescricaoAtual)
        return { erro: "Abra uma prescrição para dispensar." };
    // O setor vem direto da prescrição aberta
    const setor = SETORES[prescricaoAtual.setor];
    if (!setor)
        return { erro: "Setor inválido na prescrição." };
    const numeroLeito = Number(campoLeito.value);
    if (!Number.isInteger(numeroLeito) || numeroLeito < LEITO_MIN || numeroLeito > LEITO_MAX) {
        return { erro: `Informe um leito de ${LEITO_MIN} a ${LEITO_MAX}.` };
    }
    // Todos os medicamentos da prescrição são obrigatórios
    const faltantes = nomesFaltantes();
    if (faltantes.length > 0) {
        return { erro: `Medicamento prescrito sem lote válido em estoque: ${faltantes.join("; ")}.` };
    }
    if (carrinho.length === 0)
        return { erro: "Nenhum medicamento da prescrição tem lote válido em estoque." };
    const linhas = [];
    for (const item of carrinho) {
        const m = buscarDisponivel(item.medicamentoId);
        if (!m)
            return { erro: "Um dos medicamentos da prescrição não está mais disponível. Volte às comandas e abra a prescrição novamente." };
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
function celula(texto, classe = "") {
    const td = document.createElement("td");
    td.textContent = texto;
    if (classe)
        td.className = classe;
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
        tr.append(celula(l.medicamento.nome), celula(l.medicamento.lote), celula(formatarData(l.medicamento.validade)), celula(String(l.quantidade), "disp-num"), celula(formatarPreco(l.medicamento.preco), "disp-num"), celula(formatarPreco(l.subtotal), "disp-num"));
        checkinItens.appendChild(tr);
    });
    checkinTotal.textContent = formatarPreco(resultado.total);
    checkinErro.textContent = "";
    modal.classList.add("aberto");
    checkinConfirmar.focus();
});
// Fecha o check-in sem finalizar (a dispensação continua como estava)
function fecharCheckin() {
    if (enviando)
        return;
    modal.classList.remove("aberto");
    resumoAtual = null;
}
checkinVoltar.addEventListener("click", fecharCheckin);
modal.addEventListener("click", (evento) => {
    // Clique no fundo escuro fecha; clique dentro da caixa não
    if (evento.target === modal)
        fecharCheckin();
});
document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && modal.classList.contains("aberto"))
        fecharCheckin();
});
// ---------- 4) Confirmação: grava a dispensação (vai para o Histórico) ----------
checkinConfirmar.addEventListener("click", async () => {
    if (!resumoAtual || enviando)
        return;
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
                const corpo = (await resposta.json());
                detalhe = String(corpo.erro ?? corpo.error ?? corpo.message ?? corpo.mensagem ?? "");
            }
            catch {
                // resposta sem JSON: segue com a mensagem padrão
            }
            throw new Error(detalhe || `Falha ao registrar (status ${resposta.status}).`);
        }
        // Registra no histórico local com os dados do usuário logado
        registrarNoHistorico({ ...resumoAtual, usuario: usuarioAtual }, prescricaoId);
        // Sucesso: a prescrição foi atendida, então sai da fila
        if (prescricaoAtual)
            await removerPrescricao(prescricaoAtual.id);
        // Fecha o check-in e volta para a lista de prescrições
        enviando = false;
        modal.classList.remove("aberto");
        resumoAtual = null;
        fecharDispensacao();
        mostrarMensagem(`Dispensação registrada para ${leito} por ${usuarioAtual.nome} (${usuarioAtual.matricula}). Ela já está no Histórico.`);
        await carregarMedicamentos(); // atualiza os saldos (e os alertas dos cards da fila)
    }
    catch (erro) {
        checkinErro.textContent = erro instanceof Error ? erro.message : "Não foi possível registrar a dispensação.";
        console.error(erro);
    }
    finally {
        enviando = false;
        checkinConfirmar.disabled = false;
        checkinVoltar.disabled = false;
        checkinConfirmar.textContent = "Confirmar dispensação";
    }
});
// ---------- Início ----------
// Ao abrir a página: carrega os medicamentos válidos (necessários para achar os lotes prescritos
// e para calcular os alertas dos cards) e mostra as prescrições recebidas
desenharCarrinho();
const carregamentoInicial = carregarMedicamentos();
void recarregarPrescricoes();
// Atualiza o "há X min" e as novas prescrições a cada 30 segundos
window.setInterval(() => void recarregarPrescricoes(), 30000);
// Se outra aba (ex.: Início) criar uma prescrição nova, a fila acompanha na hora
window.addEventListener("storage", (evento) => {
    if (evento.key === CHAVE_PRESCRICOES)
        void recarregarPrescricoes();
});
// NOVO: ao voltar para esta aba, confere o estoque de novo (só se a fila estiver na tela,
// para não mexer numa dispensação que está sendo preenchida)
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !prescricaoAtual)
        void carregarMedicamentos();
});
