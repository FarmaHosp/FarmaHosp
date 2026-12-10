// ============================================================
// HISTORICO.TS - FARMAHOSP
// Histórico de dispensações com dados reais da API
//
// Funcionalidades:
// - Consulta à API de dispensações e prescrições
// - Associação entre dispensações e prescrições
// - Indicadores do mês atual
// - Pesquisa e filtros
// - Ordenação (mais recente no topo por padrão)
// - Modal de visualização dos detalhes
// - Exportação para Excel e PDF
// - Menu do usuário
// - Atualização automática ao voltar para a página
// ============================================================


// ALTERAÇÃO (médico/CRM): escolhe o médico da prescrição (dados do back-end ou fictício fixo por id)
import { escolherMedico } from "./medico.js";

// CONFIGURAÇÕES


const HIST_API_BASE = "https://farmahosp-bh74.onrender.com";

const URL_DISPENSACOES = `${HIST_API_BASE}/dispensacoes`;
const URL_PRESCRICOES = `${HIST_API_BASE}/prescricoes`;

// ALTERAÇÃO (data/hora pt-BR): fuso fixo de Brasília.
// Assim data e hora saem iguais para todos, mesmo que o navegador esteja em outro fuso.
const FUSO = "America/Sao_Paulo";


// INTERFACES


// Medicamento recebido dentro de uma dispensação.
interface MedicamentoDispensadoAPI {
    medicamento_id: number;
    medicamento_nome: string;
    lote: string;
    quantidade: number;
    preco_unitario: string | number;
}

// Dispensação recebida da API.
interface DispensacaoAPI {
    dispensacao_id: number;
    prescricao_id: number;
    leito_id: number;
    data_hora: string;

    funcionario_nome: string;
    funcionario_matricula: string;

    valor_total: string | number;

    medicamentos: MedicamentoDispensadoAPI[];
}

// Prescrição recebida da API.
interface PrescricaoAPI {
    id: number;
    id_externo: number;
    leito_id: number;
    paciente: string;
    setor: string;
    data_emissao: string;
    data_recebimento: string;
    status: string;

    // ALTERAÇÃO (médico/CRM): o back-end ainda pode não enviar; por isso são opcionais
    medico_nome?: string;
    medico_crm?: string;

    // Medicamentos prescritos (usados para saber se uma dispensação foi parcial)
    medicamentos?: {
        nome_medicamento: string;
        quantidade: number | string;
    }[];
}

// Informações da prescrição utilizadas no histórico.
interface InfoPrescricao {
    setor: string;
    paciente: string;

    // ALTERAÇÃO (médico/CRM)
    medico: string;
    crm: string;

    // Status da prescrição e o que foi prescrito
    status: string;
    itens: { nome: string; quantidade: number }[];
}

// Medicamento exibido nos detalhes.
interface ItemDispensado {
    medicamento: string;
    lote: string;
    quantidade: number;
    precoUnitario: number;
    subtotal: number;
}

// Registro utilizado internamente pela página.
interface Dispensacao {
    id: number;
    prescricaoId: number;

    dataHora: Date;

    setor: string;
    leito: string;
    paciente: string;

    // ALTERAÇÃO (médico/CRM): fica registrado junto com a dispensação
    medico: string;
    crm: string;

    responsavel: string;
    matricula: string;

    tipoMovimentacao: string;

    // true quando, depois desta dispensação, ainda faltava algo da prescrição
    parcial: boolean;

    itens: ItemDispensado[];

    quantidadeItens: number;
    valorTotal: number;
}


// ELEMENTOS HTML

function obterElemento<T extends HTMLElement>(
    seletor: string
): T | null {
    return document.querySelector<T>(seletor);
}


// Tabela e pesquisa.
const tabelaDispensacoes =
    obterElemento<HTMLTableSectionElement>("#tabela-dispensacoes");

const campoBusca =
    obterElemento<HTMLInputElement>("#busca");

const btnLimparBusca =
    obterElemento<HTMLButtonElement>("#btn-limpar-busca");

const btnExportar =
    obterElemento<HTMLButtonElement>("#btn-exportar");

const quantidadeRegistros =
    obterElemento<HTMLElement>("#quantidade-registros");


// Indicadores.
const cardTotalDispensacoes =
    obterElemento<HTMLElement>("#total-dispensacoes");

const cardValorMovimentado =
    obterElemento<HTMLElement>("#valor-movimentado");

const cardMediaDispensacao =
    obterElemento<HTMLElement>("#media-dispensacao");

const cardSetorMaiorSaida =
    obterElemento<HTMLElement>("#setor-maior-saida");


// Modal de filtros.
const modalFiltros =
    obterElemento<HTMLDialogElement>("#modal-filtros");

const btnAbrirFiltros =
    obterElemento<HTMLButtonElement>("#btn-abrir-filtros");

const btnFecharFiltros =
    obterElemento<HTMLButtonElement>("#btn-fechar-filtros");

const formFiltros =
    obterElemento<HTMLFormElement>("#form-filtros");

const contadorFiltros =
    obterElemento<HTMLElement>("#contador-filtros");

const btnLimparFiltros =
    obterElemento<HTMLButtonElement>("#btn-limpar-filtros");

const btnAplicarFiltros =
    obterElemento<HTMLButtonElement>("#btn-aplicar-filtros");


// Campos dos filtros.
const dataEspecifica =
    obterElemento<HTMLInputElement>("#data-especifica");

const dataInicial =
    obterElemento<HTMLInputElement>("#data-inicial");

const dataFinal =
    obterElemento<HTMLInputElement>("#data-final");

const filtroAcao =
    obterElemento<HTMLSelectElement>("#filtro-acao");

const filtroSetor =
    obterElemento<HTMLSelectElement>("#filtro-setor");

const filtroResponsavel =
    obterElemento<HTMLSelectElement>("#filtro-responsavel");

const ordenarPor =
    obterElemento<HTMLSelectElement>("#ordenar-por");

const valorMinimo =
    obterElemento<HTMLInputElement>("#valor-minimo");

const valorMaximo =
    obterElemento<HTMLInputElement>("#valor-maximo");


// Modal de detalhes.
const modalDispensacao =
    obterElemento<HTMLDialogElement>("#modal-dispensacao");

const detalhesDispensacao =
    obterElemento<HTMLElement>("#detalhes-dispensacao");

const btnFecharModal =
    obterElemento<HTMLButtonElement>("#btn-fechar-modal");


// Menu do usuário.
const menuUsuario =
    obterElemento<HTMLElement>(".menu-usuario__dropdown");

const btnSair =
    obterElemento<HTMLButtonElement>("#btn-sair");

// Modal de exportação.
const modalExportacao =
    obterElemento<HTMLDialogElement>("#modal-exportacao");

const btnFecharExportacao =
    obterElemento<HTMLButtonElement>("#btn-fechar-exportacao");

const btnExportarExcel =
    obterElemento<HTMLButtonElement>("#btn-exportar-excel");

const btnExportarPdf =
    obterElemento<HTMLButtonElement>("#btn-exportar-pdf");

const exportacaoTotalRegistros =
    obterElemento<HTMLElement>("#exportacao-total-registros");

const exportacaoValorTotal =
    obterElemento<HTMLElement>("#exportacao-valor-total");

const exportacaoFiltrosAplicados =
    obterElemento<HTMLElement>("#exportacao-filtros-aplicados");


//  VARIÁVEIS


let dispensacoes: Dispensacao[] = [];

let carregandoHistorico = false;

let ultimaAtualizacao = 0;

//  FUNÇÕES AUXILIARES


// Impede que textos da API sejam interpretados como HTML.
function escaparHTML(valor: unknown): string {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// Converte valores numéricos recebidos da API.
function converterNumero(
    valor: string | number | undefined
): number {

    if (typeof valor === "number") {
        return Number.isFinite(valor) ? valor : 0;
    }

    if (valor === undefined || valor === null || valor === "") {
        return 0;
    }

    const texto = String(valor).trim();

    // Trata valores no formato brasileiro: 1.234,56.
    if (texto.includes(",")) {
        const normalizado = texto
            .replace(/\./g, "")
            .replace(",", ".");

        const numero = Number(normalizado);

        return Number.isFinite(numero) ? numero : 0;
    }

    const numero = Number(texto);

    return Number.isFinite(numero) ? numero : 0;
}


// Formata valores em reais.
function formatarMoeda(valor: number): string {
    return valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


// ALTERAÇÃO (data/hora pt-BR): formata a data (dd/mm/aaaa) no fuso de Brasília.
function formatarData(data: Date): string {
    return data.toLocaleDateString("pt-BR", { timeZone: FUSO });
}


// ALTERAÇÃO (data/hora pt-BR): formata o horário (hh:mm) no fuso de Brasília.
function formatarHorario(data: Date): string {
    return data.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: FUSO
    });
}


// ALTERAÇÃO (data/hora pt-BR): o formato brasileiro (DD/MM/YYYY) é testado PRIMEIRO.
// Antes, o navegador tentava ler "09/12/2026" como MM/DD (12 de setembro) sem dar erro,
// o que trocava dia e mês e bagunçava a ordem do histórico.
function converterDataDoBackend(valor: string): Date {

    if (!valor) {
        return new Date(0);
    }

    // 1º: formato brasileiro DD/MM/YYYY[, HH:MM[:SS]].
    const correspondencia = valor.trim().match(
        /^(\d{2})\/(\d{2})\/(\d{4})(?:[,\s]+(\d{2}):(\d{2})(?::(\d{2}))?)?$/
    );

    if (correspondencia) {

        const dia = Number(correspondencia[1]);
        const mes = Number(correspondencia[2]) - 1;
        const ano = Number(correspondencia[3]);

        const hora = Number(correspondencia[4] ?? 0);
        const minuto = Number(correspondencia[5] ?? 0);
        const segundo = Number(correspondencia[6] ?? 0);

        return new Date(
            ano,
            mes,
            dia,
            hora,
            minuto,
            segundo
        );
    }

    // 2º: datas ISO (ex.: 2026-12-09T17:30:00.000Z).
    const dataISO = new Date(valor);

    if (!Number.isNaN(dataISO.getTime())) {
        return dataISO;
    }

    return new Date(0);
}


// Converte o nome do setor.
function formatarSetor(setor: string | undefined): string {

    if (!setor) {
        return "Não informado";
    }

    const setores: Record<string, string> = {
        UTI_ADULTO: "UTI Adulto",
        CLINICA_MEDICA: "Clínica Médica",
        ENFERMARIA: "Enfermaria",
        EMFERMARIA: "Enfermaria"
    };

    const chave = setor.trim().toUpperCase();

    return setores[chave] ?? setor.replace(/_/g, " ");
}


// Converte o identificador do leito para texto.
function formatarLeito(leitoId: number): string {
    return leitoId ? String(leitoId) : "—";
}


// ALTERAÇÃO (data/hora pt-BR): retorna a data no formato YYYY-MM-DD, no fuso de Brasília.
// ("en-CA" é só um truque do JavaScript para obter o formato ano-mês-dia.)
function obterDataISO(data: Date): string {
    return data.toLocaleDateString("en-CA", { timeZone: FUSO });
}


// ALTERAÇÃO (data/hora pt-BR): data e hora completas ("09/12/2026, 14:30:00") no fuso de Brasília.
// Usada nas exportações para Excel e PDF.
function formatarDataHoraCompleta(data: Date): string {
    return data.toLocaleString("pt-BR", { timeZone: FUSO });
}



// ÍCONE DE DISPENSAÇÃO PARCIAL
// Triângulo de alerta com um "P" no meio. Os estilos estão no próprio SVG, então não depende do CSS da página.

function iconeParcial(): string {

    return `
        <span
            class="icone-parcial"
            title="Dispensação parcial: parte da prescrição continua pendente"
            role="img"
            aria-label="Dispensação parcial"
            style="display:inline-flex;vertical-align:middle;margin-left:6px;color:#b45309;"
        >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path
                    d="M12 3 2 21h20L12 3z"
                    fill="#fff3cd"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                />
                <text
                    x="12"
                    y="18"
                    text-anchor="middle"
                    font-size="10"
                    font-weight="700"
                    font-family="Arial, sans-serif"
                    fill="currentColor"
                >P</text>
            </svg>
        </span>
    `;

}


// CONSULTA À API

async function buscarDadosAPI<T>(url: string): Promise<T[]> {

    const resposta = await fetch(url);

    if (!resposta.ok) {
        throw new Error(
            `Erro ao consultar ${url}: ${resposta.status}`
        );
    }

    const dados: unknown = await resposta.json();

    // A API pode retornar uma lista diretamente.
    if (Array.isArray(dados)) {
        return dados as T[];
    }

    // Também aceita respostas no formato { data: [...] }.
    if (
        dados &&
        typeof dados === "object" &&
        "data" in dados &&
        Array.isArray((dados as { data: unknown }).data)
    ) {
        return (dados as { data: T[] }).data;
    }

    throw new Error(
        "A API retornou um formato de dados inesperado."
    );
}


// CARREGAMENTO DO HISTÓRICO



async function carregarHistorico(): Promise<void> {

    // Evita consultas simultâneas.
    if (carregandoHistorico) {
        return;
    }

    if (!tabelaDispensacoes) {
        console.error("Tabela de dispensações não encontrada.");
        return;
    }

    carregandoHistorico = true;

    mostrarMensagemTabela("Carregando dispensações...");

    try {

        // Consulta as dispensações realizadas.
        const dadosDispensacoes =
            await buscarDadosAPI<DispensacaoAPI>(
                URL_DISPENSACOES
            );

        console.log(
            "DISPENSAÇÕES RETORNADAS PELA API:",
            dadosDispensacoes
        );

        // Consulta complementar: informações das prescrições.
        let dadosPrescricoes: PrescricaoAPI[] = [];

        try {

            dadosPrescricoes =
                await buscarDadosAPI<PrescricaoAPI>(
                    URL_PRESCRICOES
                );

            console.log(
                "PRESCRIÇÕES RETORNADAS PELA API:",
                dadosPrescricoes
            );

        } catch (erro) {

            console.warn(
                "Não foi possível consultar as prescrições:",
                erro
            );

        }

        // Cria um mapa para encontrar rapidamente uma prescrição pelo ID.
        const mapaPrescricoes =
            new Map<number, InfoPrescricao>();

        dadosPrescricoes.forEach((prescricao) => {

            const id = Number(prescricao.id);

            if (!id) {
                return;
            }

            // ALTERAÇÃO (médico/CRM): médico da prescrição (back-end ou fictício fixo por id)
            const medico = escolherMedico(
                id,
                prescricao.medico_nome,
                prescricao.medico_crm
            );

            mapaPrescricoes.set(id, {

                setor: formatarSetor(prescricao.setor),

                paciente: prescricao.paciente ?? "Não informado",

                medico: medico.nome,

                crm: medico.crm,

                status: String(prescricao.status ?? ""),

                itens: (prescricao.medicamentos ?? []).map((item) => ({

                    nome: String(item.nome_medicamento ?? ""),

                    quantidade: converterNumero(item.quantidade)

                }))

            });

        });

        // Converte os dados recebidos para o formato da página.
        dispensacoes = agruparDispensacoes(
            dadosDispensacoes,
            mapaPrescricoes
        );

        // Verifica o resultado do agrupamento.
        console.log(
            "DISPENSAÇÕES AGRUPADAS:",
            dispensacoes
        );

        console.log(
            "TOTAL DE DISPENSAÇÕES:",
            dispensacoes.length
        );

        // Atualiza os elementos da página.
        preencherFiltros();

        aplicarFiltros();

        atualizarIndicadoresMensais();

        ultimaAtualizacao = Date.now();

    } catch (erro) {

        console.error(
            "Erro ao carregar histórico:",
            erro
        );

        mostrarMensagemTabela(
            "Não foi possível carregar o histórico. Verifique a conexão com a API."
        );

        dispensacoes = [];

        atualizarQuantidadeRegistros(0);

        atualizarIndicadoresMensais();

    } finally {

        carregandoHistorico = false;

    }
}


// RELACIONAMENTO DAS DISPENSAÇÕES E PRESCRIÇÕES


function agruparDispensacoes(
    dados: DispensacaoAPI[],
    prescricoes: Map<number, InfoPrescricao>
): Dispensacao[] {

    const registros: Dispensacao[] = dados.map((registro) => {

        // O prescricao_id da dispensação corresponde ao id da prescrição.
        const prescricaoId = Number(registro.prescricao_id);

        // Busca paciente e setor da prescrição correspondente.
        const infoPrescricao = prescricoes.get(prescricaoId);

        // ALTERAÇÃO (médico/CRM): se a prescrição não veio da API, o mesmo médico fictício
        // (sempre o mesmo para este id) é usado, então o registro nunca fica sem médico.
        const medicoFallback = escolherMedico(prescricaoId);


        // Converte os medicamentos da dispensação.
        const itens: ItemDispensado[] =
            (registro.medicamentos ?? []).map((medicamento) => {

                const quantidade = converterNumero(
                    medicamento.quantidade
                );

                const precoUnitario = converterNumero(
                    medicamento.preco_unitario
                );

                return {

                    medicamento:
                        medicamento.medicamento_nome ??
                        "Medicamento não informado",

                    lote:
                        medicamento.lote ?? "Não informado",

                    quantidade,

                    precoUnitario,

                    subtotal: quantidade * precoUnitario

                };

            });


        // Utiliza o valor total informado pelo back-end.
        const valorTotal = converterNumero(
            registro.valor_total
        );


        return {

            id: Number(registro.dispensacao_id),

            prescricaoId,

            dataHora: converterDataDoBackend(
                registro.data_hora
            ),

            setor:
                infoPrescricao?.setor ?? "Não informado",

            leito: formatarLeito(
                Number(registro.leito_id)
            ),

            paciente:
                infoPrescricao?.paciente ?? "Não informado",

            medico:
                infoPrescricao?.medico ?? medicoFallback.nome,

            crm:
                infoPrescricao?.crm ?? medicoFallback.crm,

            responsavel:
                registro.funcionario_nome ?? "Não informado",

            matricula:
                registro.funcionario_matricula ?? "—",

            tipoMovimentacao: "Dispensação",

            // Calculado logo abaixo, em marcarParciais.
            parcial: false,

            itens,

            quantidadeItens: itens.length,

            valorTotal

        };

    });


    // Descobre quais dispensações foram parciais.
    marcarParciais(registros, prescricoes);


    // ALTERAÇÃO (ordenação): mais recentes primeiro.
    // Desempate pelo id (sempre cresce): se as datas forem iguais ou inválidas, o maior id fica no topo.
    return registros.sort((a, b) => {

        return b.dataHora.getTime() - a.dataHora.getTime() || b.id - a.id;

    });

}


// MARCAÇÃO DAS DISPENSAÇÕES PARCIAIS
//
// A API não diz se uma dispensação foi parcial, então a página calcula:
// para cada prescrição, percorre as dispensações da mais antiga para a mais nova, somando o que já foi
// dispensado de cada medicamento. Se, depois de uma dispensação, algum medicamento ainda estava abaixo
// da quantidade prescrita, ela foi PARCIAL.
// Se os nomes dos medicamentos não puderem ser comparados, usa o status da prescrição
// (PARCIALMENTE_DISPENSADA vale para a dispensação mais recente dela).

function normalizarNomeMedicamento(nome: string): string {
    return nome.trim().replace(/\s+/g, " ").toLowerCase();
}


function marcarParciais(
    registros: Dispensacao[],
    prescricoes: Map<number, InfoPrescricao>
): void {

    // Agrupa as dispensações por prescrição.
    const porPrescricao = new Map<number, Dispensacao[]>();

    registros.forEach((registro) => {

        const lista = porPrescricao.get(registro.prescricaoId) ?? [];

        lista.push(registro);

        porPrescricao.set(registro.prescricaoId, lista);

    });


    porPrescricao.forEach((lista, prescricaoId) => {

        const info = prescricoes.get(prescricaoId);

        // Da mais antiga para a mais nova (empate: menor id).
        lista.sort((a, b) =>
            a.dataHora.getTime() - b.dataHora.getTime() || a.id - b.id
        );


        // Quanto foi prescrito de cada medicamento.
        const prescrito = new Map<string, number>();

        (info?.itens ?? []).forEach((item) => {

            const chave = normalizarNomeMedicamento(item.nome);

            prescrito.set(chave, (prescrito.get(chave) ?? 0) + item.quantidade);

        });


        // Só usa a soma por medicamento se os nomes dispensados casarem com os prescritos.
        const nomesCasam = lista.some((registro) =>
            registro.itens.some((item) =>
                prescrito.has(normalizarNomeMedicamento(item.medicamento))
            )
        );


        const dispensado = new Map<string, number>();

        lista.forEach((registro, indice) => {

            registro.itens.forEach((item) => {

                const chave = normalizarNomeMedicamento(item.medicamento);

                dispensado.set(chave, (dispensado.get(chave) ?? 0) + item.quantidade);

            });


            if (prescrito.size > 0 && nomesCasam) {

                registro.parcial = Array.from(prescrito.entries()).some(
                    ([chave, quantidade]) => (dispensado.get(chave) ?? 0) < quantidade
                );

            } else {

                registro.parcial =
                    info?.status === "PARCIALMENTE_DISPENSADA" &&
                    indice === lista.length - 1;

            }

        });

    });

}

// MENSAGENS DA TABELA

function mostrarMensagemTabela(mensagem: string): void {

    const corpo = tabelaDispensacoes;

    if (!corpo) {
        console.error("Corpo da tabela não encontrado.");
        return;
    }

    corpo.innerHTML = `
        <tr>
            <td colspan="9" class="mensagem-tabela">
                ${escaparHTML(mensagem)}
            </td>
        </tr>
    `;
}

// RENDERIZAÇÃO DA TABELA

function renderizarTabela(registros: Dispensacao[]): void {

    const corpo = tabelaDispensacoes;

    if (!corpo) {
        return;
    }

    if (registros.length === 0) {

        mostrarMensagemTabela(
            "Nenhuma dispensação encontrada."
        );

        atualizarQuantidadeRegistros(0);

        return;
    }


    corpo.innerHTML = registros.map((registro) => {

        const busca = [
            registro.id,
            registro.prescricaoId,
            registro.setor,
            registro.leito,
            registro.paciente,
            registro.medico,
            registro.crm,
            registro.responsavel,
            registro.matricula,
            ...registro.itens.map((item) => item.medicamento)
        ].join(" ").toLowerCase();


        return `
            <tr
                data-id="${registro.id}"
                data-data="${obterDataISO(registro.dataHora)}"
                data-valor="${registro.valorTotal}"
                data-setor="${escaparHTML(registro.setor)}"
                data-responsavel="${escaparHTML(registro.responsavel)}"
                data-acao="dispensacao"
                data-busca="${escaparHTML(busca)}"
            >

                <td>
                    #${registro.id}
                    ${registro.parcial ? iconeParcial() : ""}
                </td>

                <td>
                    ${escaparHTML(registro.setor)}
                </td>

                <td>
                    ${escaparHTML(registro.leito)}
                </td>

                <!-- ALTERAÇÃO (médico/CRM): nome do médico e, embaixo, o CRM -->
                <td>
                    <span>
                        ${escaparHTML(registro.medico)}
                    </span>

                    <small>
                        ${escaparHTML(registro.crm)}
                    </small>
                </td>

                <td>
                    <span class="quantidade-itens">
                        ${registro.quantidadeItens}
                    </span>

                    ${registro.quantidadeItens === 1
                        ? "medicamento"
                        : "medicamentos"}
                </td>

                <td>
                    <strong>
                        ${formatarMoeda(registro.valorTotal)}
                    </strong>
                </td>

                <td>
                    <span>
                        ${formatarData(registro.dataHora)}
                    </span>

                    <small>
                        ${formatarHorario(registro.dataHora)}
                    </small>
                </td>

                <td>
                    ${escaparHTML(registro.responsavel)}
                </td>

                <td>
                    <button
                        type="button"
                        class="btn-visualizar"
                        data-visualizar="${registro.id}"
                    >
                        Visualizar
                    </button>
                </td>

            </tr>
        `;

    }).join("");


    atualizarQuantidadeRegistros(registros.length);
}

// QUANTIDADE DE REGISTROS

function atualizarQuantidadeRegistros(
    quantidade: number
): void {

    if (!quantidadeRegistros) {
        return;
    }

    quantidadeRegistros.textContent =
        `${quantidade} ${quantidade === 1 ? "registro" : "registros"}`;
}

// INDICADORES MENSAIS


function atualizarIndicadoresMensais(): void {

    // Utiliza todas as dispensações recebidas da API.
    const registros = dispensacoes;

    const total = registros.length;

    // Calcula o valor total movimentado.
    const valorTotal = registros.reduce(
        (soma, registro) => soma + registro.valorTotal,
        0
    );

    // Calcula a média por dispensação.
    const media = total > 0 ? valorTotal / total : 0;

    // Conta quantas dispensações cada setor possui.
    const quantidadePorSetor = new Map<string, number>();

    registros.forEach((registro) => {

        const setor = registro.setor;

        quantidadePorSetor.set(
            setor,
            (quantidadePorSetor.get(setor) ?? 0) + 1
        );

    });

    // Identifica o setor com mais dispensações.
    let setorMaiorSaida = "—";
    let maiorQuantidade = 0;

    quantidadePorSetor.forEach((quantidade, setor) => {

        if (quantidade > maiorQuantidade) {
            maiorQuantidade = quantidade;
            setorMaiorSaida = setor;
        }

    });

    // Atualiza os elementos HTML.
    if (cardTotalDispensacoes) {
        cardTotalDispensacoes.textContent =
            total.toLocaleString("pt-BR");
    }

    if (cardValorMovimentado) {
        cardValorMovimentado.textContent =
            formatarMoeda(valorTotal);
    }

    if (cardMediaDispensacao) {
        cardMediaDispensacao.textContent =
            formatarMoeda(media);
    }

    if (cardSetorMaiorSaida) {
        cardSetorMaiorSaida.textContent =
            setorMaiorSaida;
    }

    console.log("RESUMO DOS INDICADORES:", {
        total,
        valorTotal,
        media,
        setorMaiorSaida,
        quantidadePorSetor
    });
}


// PREENCHIMENTO DOS FILTROS

function preencherFiltros(): void {

    preencherSelect(
        filtroSetor,
        dispensacoes.map((registro) => registro.setor)
    );

    preencherSelect(
        filtroResponsavel,
        dispensacoes.map((registro) => registro.responsavel)
    );

}


function preencherSelect(
    select: HTMLSelectElement | null,
    valores: string[]
): void {

    if (!select) {
        return;
    }

    const valorSelecionado = select.value;

    const valoresUnicos = Array.from(
        new Set(valores.filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "pt-BR"));


    const primeiraOpcao = select.options[0];

    const textoPrimeiraOpcao =
        primeiraOpcao?.textContent ?? "Todos";


    select.innerHTML = `
        <option value="">
            ${escaparHTML(textoPrimeiraOpcao)}
        </option>
    `;


    valoresUnicos.forEach((valor) => {

        const opcao = document.createElement("option");

        opcao.value = valor;

        opcao.textContent = valor;

        select.appendChild(opcao);

    });


    // Mantém a opção selecionada se ela ainda existir.
    if (valoresUnicos.includes(valorSelecionado)) {

        select.value = valorSelecionado;

    }

}

// PESQUISA

function pesquisarRegistros(
    registros: Dispensacao[]
): Dispensacao[] {

    const termo = campoBusca?.value
        .trim()
        .toLowerCase() ?? "";


    if (!termo) {
        return registros;
    }


    return registros.filter((registro) => {

        const conteudo = [

            registro.id,

            registro.prescricaoId,

            registro.setor,

            registro.leito,

            registro.paciente,

            registro.medico,

            registro.crm,

            registro.responsavel,

            registro.matricula,

            ...registro.itens.map((item) => item.medicamento),

            ...registro.itens.map((item) => item.lote)

        ].join(" ").toLowerCase();


        return conteudo.includes(termo);

    });

}

// APLICAÇÃO DOS FILTROS

function aplicarFiltros(): void {

    let resultado = [...dispensacoes];


    // Pesquisa.
    resultado = pesquisarRegistros(resultado);


    // Data específica.
    if (dataEspecifica?.value) {

        resultado = resultado.filter((registro) => {

            return obterDataISO(registro.dataHora) ===
                dataEspecifica.value;

        });

    }


    // Data inicial.
    if (dataInicial?.value) {

        resultado = resultado.filter((registro) => {

            return obterDataISO(registro.dataHora) >=
                dataInicial.value;

        });

    }


    // Data final.
    if (dataFinal?.value) {

        resultado = resultado.filter((registro) => {

            return obterDataISO(registro.dataHora) <=
                dataFinal.value;

        });

    }


    // Tipo de movimentação.
    if (filtroAcao?.value) {

        resultado = resultado.filter((registro) => {

            return registro.tipoMovimentacao.toLowerCase() ===
                filtroAcao.value.toLowerCase();

        });

    }


    // Setor.
    if (filtroSetor?.value) {

        resultado = resultado.filter((registro) => {

            return registro.setor === filtroSetor.value;

        });

    }


    // Responsável.
    if (filtroResponsavel?.value) {

        resultado = resultado.filter((registro) => {

            return registro.responsavel === filtroResponsavel.value;

        });

    }


    // Valor mínimo.
    if (valorMinimo?.value) {

        const minimo = converterNumero(valorMinimo.value);

        resultado = resultado.filter((registro) => {

            return registro.valorTotal >= minimo;

        });

    }


    // Valor máximo.
    if (valorMaximo?.value) {

        const maximo = converterNumero(valorMaximo.value);

        resultado = resultado.filter((registro) => {

            return registro.valorTotal <= maximo;

        });

    }


    resultado = ordenarRegistros(resultado);


    renderizarTabela(resultado);

    atualizarContadorFiltros();

}



// ORDENAÇÃO
// ALTERAÇÃO (ordenação): desempate pelo id em todas as datas.
// Padrão ("data-recente"): a dispensação mais recente fica no topo.

function ordenarRegistros(
    registros: Dispensacao[]
): Dispensacao[] {

    const ordenacao = ordenarPor?.value || "data-recente";


    switch (ordenacao) {

        case "data-antiga":

            return registros.sort(
                (a, b) =>
                    a.dataHora.getTime() - b.dataHora.getTime() || a.id - b.id
            );


        case "valor-maior":

            return registros.sort(
                (a, b) => b.valorTotal - a.valorTotal || b.id - a.id
            );


        case "valor-menor":

            return registros.sort(
                (a, b) => a.valorTotal - b.valorTotal || b.id - a.id
            );


        case "original":

            return registros.sort(
                (a, b) => a.id - b.id
            );


        case "data-recente":

        default:

            return registros.sort(
                (a, b) =>
                    b.dataHora.getTime() - a.dataHora.getTime() || b.id - a.id
            );

    }

}


//9 CONTADOR DE FILTROS

function atualizarContadorFiltros(): void {

    if (!contadorFiltros) {
        return;
    }


    const campos = [

        dataEspecifica,

        dataInicial,

        dataFinal,

        filtroAcao,

        filtroSetor,

        filtroResponsavel,

        valorMinimo,

        valorMaximo

    ];


    const quantidade = campos.filter((campo) => {

        return Boolean(campo?.value);

    }).length;


    if (quantidade > 0) {

        contadorFiltros.textContent = String(quantidade);

        contadorFiltros.classList.remove("oculto");

    } else {

        contadorFiltros.textContent = "0";

        contadorFiltros.classList.add("oculto");

    }

}

// LIMPEZA DOS FILTROS

function limparFiltros(): void {

    formFiltros?.reset();

    if (ordenarPor) {
        ordenarPor.value = "data-recente";
    }

    aplicarFiltros();

}

// MODAL DE FILTROS


function abrirModalFiltros(): void {

    if (!modalFiltros) {
        return;
    }

    if (!modalFiltros.open) {
        modalFiltros.showModal();
    }

}


function fecharModalFiltros(): void {

    modalFiltros?.close();

}

// MODAL DE VISUALIZAÇÃO

function abrirDetalhes(id: number): void {

    const registro = dispensacoes.find(
        (item) => item.id === id
    );


    if (
        !registro ||
        !modalDispensacao ||
        !detalhesDispensacao
    ) {
        return;
    }


    // Monta a lista de medicamentos.
    const listaItens = registro.itens.map((item) => {

        return `
            <div class="item-detalhe">

                <div class="item-detalhe__informacoes">

                    <strong>
                        ${escaparHTML(item.medicamento)}
                    </strong>

                    <span>
                        Lote: ${escaparHTML(item.lote)}
                    </span>

                    <span>
                        Quantidade: ${item.quantidade}
                    </span>

                </div>

                <div class="item-detalhe__valores">

                    <span>
                        Unitário: ${formatarMoeda(item.precoUnitario)}
                    </span>

                    <strong>
                        ${formatarMoeda(item.subtotal)}
                    </strong>

                </div>

            </div>
        `;

    }).join("");


    detalhesDispensacao.innerHTML = `

        <div class="detalhes-cabecalho">

            <div class="identificacao">

                <span>
                    Registro de dispensação
                </span>

                <h2>
                    #${registro.id}
                </h2>

            </div>

            <span class="status-dispensacao">
                ${registro.parcial
                    ? `Dispensação parcial ${iconeParcial()}`
                    : "Dispensação"}
            </span>

        </div>


        <div class="detalhes-informacoes">

            <div class="informacao">
                <span>Prescrição</span>
                <strong>#${registro.prescricaoId}</strong>
            </div>

            <div class="informacao">
                <span>Paciente</span>
                <strong>${escaparHTML(registro.paciente)}</strong>
            </div>

            <div class="informacao">
                <span>Médico</span>
                <strong>${escaparHTML(registro.medico)}</strong>
            </div>

            <div class="informacao">
                <span>CRM</span>
                <strong>${escaparHTML(registro.crm)}</strong>
            </div>

            <div class="informacao">
                <span>Setor</span>
                <strong>${escaparHTML(registro.setor)}</strong>
            </div>

            <div class="informacao">
                <span>Leito</span>
                <strong>${escaparHTML(registro.leito)}</strong>
            </div>

            <div class="informacao">
                <span>Responsável pela Dispensação</span>
                <strong>${escaparHTML(registro.responsavel)}</strong>
            </div>

            <div class="informacao">
                <span>Matrícula</span>
                <strong>${escaparHTML(registro.matricula)}</strong>
            </div>

            <div class="informacao">
                <span>Data</span>
                <strong>${formatarData(registro.dataHora)}</strong>
            </div>

            <div class="informacao">
                <span>Horário</span>
                <strong>${formatarHorario(registro.dataHora)}</strong>
            </div>

            <div class="informacao">
                <span>Tipo de movimentação</span>
                <strong>${escaparHTML(registro.tipoMovimentacao)}</strong>
            </div>

            <div class="informacao">
                <span>Quantidade de itens</span>
                <strong>${registro.quantidadeItens}</strong>
            </div>

        </div>


        <div class="detalhes-itens">

            <h3>
                Medicamentos dispensados
            </h3>

            ${listaItens || "<p>Nenhum medicamento encontrado.</p>"}

        </div>


        <div class="detalhes-total">

            <span>
                Valor total da dispensação
            </span>

            <strong>
                ${formatarMoeda(registro.valorTotal)}
            </strong>

        </div>

    `;


    if (!modalDispensacao.open) {
        modalDispensacao.showModal();
    }

}


function fecharModalDetalhes(): void {

    modalDispensacao?.close();

}


// EXPORTAÇÃO - CARREGAMENTO DAS BIBLIOTECAS


async function carregarBiblioteca(
    url: string
): Promise<any> {

    return import(
        /* @vite-ignore */
        url
    );

}



// EXPORTAÇÃO PARA EXCEL

async function exportarExcel(): Promise<boolean> {

    try {

        const XLSX = await carregarBiblioteca(
            "https://cdn.sheetjs.com/xlsx-0.18.5/package/xlsx.mjs"
        );


        const registros = obterRegistrosVisiveis();


        // Aba de resumo.
        const dadosResumo = [

            ["FarmaHosp - Relatório de Histórico"],

            // ALTERAÇÃO (data/hora pt-BR): data de exportação no fuso de Brasília
            ["Data de exportação", formatarDataHoraCompleta(new Date())],

            ["Total de dispensações", registros.length],

            [
                "Valor movimentado",
                registros.reduce(
                    (total, item) => total + item.valorTotal,
                    0
                )
            ]

        ];


        // Aba de dispensações.
        const dadosDispensacoes = registros.map((registro) => ({

            "Registro": registro.id,

            "Prescrição": registro.prescricaoId,

            "Setor": registro.setor,

            "Leito": registro.leito,

            "Paciente": registro.paciente,

            "Médico": registro.medico,

            "CRM": registro.crm,

            "Responsável": registro.responsavel,

            "Matrícula": registro.matricula,

            "Tipo de movimentação": registro.tipoMovimentacao,

            "Data": formatarData(registro.dataHora),

            "Horário": formatarHorario(registro.dataHora),

            "Quantidade de itens": registro.quantidadeItens,

            "Valor total": registro.valorTotal

        }));


        // Aba de medicamentos.
        const dadosItens = registros.flatMap((registro) => {

            return registro.itens.map((item) => ({

                "Registro": registro.id,

                "Prescrição": registro.prescricaoId,

                "Setor": registro.setor,

                "Leito": registro.leito,

                "Paciente": registro.paciente,

                "Médico": registro.medico,

                "CRM": registro.crm,

                "Medicamento": item.medicamento,

                "Lote": item.lote,

                "Quantidade": item.quantidade,

                "Preço unitário": item.precoUnitario,

                "Subtotal": item.subtotal

            }));

        });


        const planilha = XLSX.utils.book_new();


        const abaResumo =
            XLSX.utils.aoa_to_sheet(dadosResumo);

        const abaDispensacoes =
            XLSX.utils.json_to_sheet(dadosDispensacoes);

        const abaItens =
            XLSX.utils.json_to_sheet(dadosItens);


        XLSX.utils.book_append_sheet(
            planilha,
            abaResumo,
            "Resumo"
        );

        XLSX.utils.book_append_sheet(
            planilha,
            abaDispensacoes,
            "Dispensações"
        );

        XLSX.utils.book_append_sheet(
            planilha,
            abaItens,
            "Itens"
        );


        XLSX.writeFile(
            planilha,
            `farmahosp-historico-${obterDataISO(new Date())}.xlsx`
        );

        return true;

    } catch (erro) {

        console.error(
            "Erro ao exportar Excel:",
            erro
        );

        alert(
            "Não foi possível gerar o arquivo Excel."
        );

        return false;
    }

}

// EXPORTAÇÃO PARA PDF

async function exportarPDF(): Promise<boolean> {

    try {

        const jsPDFModule = await carregarBiblioteca(
            "https://esm.sh/jspdf@2.5.1"
        );

        const autoTableModule = await carregarBiblioteca(
            "https://esm.sh/jspdf-autotable@3.8.2"
        );


        const jsPDF = jsPDFModule.jsPDF;

        const autoTable = autoTableModule.default;


        const documento = new jsPDF({
            orientation: "landscape"
        });


        const registros = obterRegistrosVisiveis();


        documento.setFontSize(16);

        documento.text(
            "FarmaHosp - Histórico de Dispensações",
            14,
            16
        );


        documento.setFontSize(9);

        // ALTERAÇÃO (data/hora pt-BR): data de exportação no fuso de Brasília
        documento.text(
            `Exportado em: ${formatarDataHoraCompleta(new Date())}`,
            14,
            23
        );


        const total = registros.reduce(
            (soma, registro) => soma + registro.valorTotal,
            0
        );


        documento.text(
            `Registros: ${registros.length} | Valor movimentado: ${formatarMoeda(total)}`,
            14,
            30
        );


        autoTable(documento, {

            startY: 36,

            head: [[

                "Registro",

                "Setor",

                "Leito",

                "Paciente",

                "Médico (CRM)",

                "Itens",

                "Valor total",

                "Data",

                "Horário",

                "Responsável"

            ]],

            body: registros.map((registro) => [

                `#${registro.id}`,

                registro.setor,

                registro.leito,

                registro.paciente,

                `${registro.medico} (${registro.crm})`,

                String(registro.quantidadeItens),

                formatarMoeda(registro.valorTotal),

                formatarData(registro.dataHora),

                formatarHorario(registro.dataHora),

                registro.responsavel

            ]),

            styles: {

                fontSize: 8,

                cellPadding: 3

            },

            headStyles: {

                fillColor: [22, 78, 99]

            }

        });


        documento.save(
            `farmahosp-historico-${obterDataISO(new Date())}.pdf`
        );

        return true;

    } catch (erro) {

        console.error(
            "Erro ao exportar PDF:",
            erro
        );

        alert(
            "Não foi possível gerar o arquivo PDF."
        );

        return false;
    }

}

// REGISTROS VISÍVEIS PARA EXPORTAÇÃO
// ALTERAÇÃO (ordenação): mantém a ordem exibida na tabela (mais recente no topo) também na exportação.

function obterRegistrosVisiveis(): Dispensacao[] {

    if (!tabelaDispensacoes) {
        return [];
    }


    const idsVisiveis = Array.from(

        tabelaDispensacoes.querySelectorAll<HTMLTableRowElement>(
            "tbody tr[data-id]"
        )

    ).map((linha) => Number(linha.dataset.id));


    const porId = new Map<number, Dispensacao>(
        dispensacoes.map((registro) => [registro.id, registro])
    );


    return idsVisiveis
        .map((id) => porId.get(id))
        .filter((registro): registro is Dispensacao => registro !== undefined);

}

// MODAL DE EXPORTAÇÃO

function formatarDataCurta(dataISO: string): string {
    const [ano, mes, dia] = dataISO.split("-");
    return `${dia}/${mes}/${ano}`;
}

function obterFiltrosAplicados(): { rotulo: string; valor: string }[] {

    const filtros: { rotulo: string; valor: string }[] = [];

    const textoSelecionado = (select: HTMLSelectElement | null): string =>
        select?.selectedOptions[0]?.textContent?.trim() ?? "";

    const busca = campoBusca?.value.trim();

    if (busca) filtros.push({ rotulo: "Busca", valor: busca });

    if (dataEspecifica?.value) {
        filtros.push({ rotulo: "Data", valor: formatarDataCurta(dataEspecifica.value) });
    }

    if (dataInicial?.value) {
        filtros.push({ rotulo: "De", valor: formatarDataCurta(dataInicial.value) });
    }

    if (dataFinal?.value) {
        filtros.push({ rotulo: "Até", valor: formatarDataCurta(dataFinal.value) });
    }

    if (filtroAcao?.value) {
        filtros.push({ rotulo: "Ação", valor: textoSelecionado(filtroAcao) });
    }

    if (filtroSetor?.value) {
        filtros.push({ rotulo: "Setor", valor: filtroSetor.value });
    }

    if (filtroResponsavel?.value) {
        filtros.push({ rotulo: "Responsável", valor: filtroResponsavel.value });
    }

    if (valorMinimo?.value) {
        filtros.push({
            rotulo: "Mín.",
            valor: formatarMoeda(converterNumero(valorMinimo.value))
        });
    }

    if (valorMaximo?.value) {
        filtros.push({
            rotulo: "Máx.",
            valor: formatarMoeda(converterNumero(valorMaximo.value))
        });
    }

    return filtros;
}

function atualizarResumoExportacao(): void {

    const registros = obterRegistrosVisiveis();

    const total = registros.reduce(
        (soma, registro) => soma + registro.valorTotal,
        0
    );

    if (exportacaoTotalRegistros) {
        exportacaoTotalRegistros.textContent =
            registros.length.toLocaleString("pt-BR");
    }

    if (exportacaoValorTotal) {
        exportacaoValorTotal.textContent = formatarMoeda(total);
    }

    if (exportacaoFiltrosAplicados) {

        const filtros = obterFiltrosAplicados();

        exportacaoFiltrosAplicados.innerHTML = filtros.length > 0
            ? filtros.map((filtro) => `
                <span class="chip">
                    <b>${escaparHTML(filtro.rotulo)}</b>
                    ${escaparHTML(filtro.valor)}
                </span>
            `).join("")
            : `<span class="chip chip--vazio">Nenhum filtro aplicado</span>`;
    }

    // Sem registros, não há o que exportar.
    const semRegistros = registros.length === 0;

    [btnExportarExcel, btnExportarPdf].forEach((botao) => {
        if (botao) botao.disabled = semRegistros;
    });
}

function abrirModalExportacao(): void {

    if (!modalExportacao) {
        return;
    }

    atualizarResumoExportacao();

    if (!modalExportacao.open) {
        modalExportacao.showModal();
    }
}

function fecharModalExportacao(): void {
    modalExportacao?.close();
}

async function executarExportacao(
    exportar: () => Promise<boolean>,
    botao: HTMLButtonElement | null
): Promise<void> {

    if (!botao) {
        return;
    }

    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");

    try {
        if (await exportar()) {
            fecharModalExportacao();
        }
    } catch (erro) {
        console.error("Erro durante a exportação:", erro);
        alert("Não foi possível gerar o arquivo.");
    } finally {
        botao.removeAttribute("aria-busy");
        atualizarResumoExportacao();
    }
}

// MENU DO USUÁRIO

function configurarMenuUsuario(): void {

    if (!menuUsuario) {
        return;
    }


    const botaoMenu = obterElemento<HTMLElement>(
        ".menu-usuario__botao"
    );


    botaoMenu?.addEventListener("click", (evento) => {

        evento.stopPropagation();

        menuUsuario.classList.toggle("ativo");

    });


    document.addEventListener("click", (evento) => {

        const alvo = evento.target as Node;


        if (
            !menuUsuario.contains(alvo) &&
            !botaoMenu?.contains(alvo)
        ) {

            menuUsuario.classList.remove("ativo");

        }

    });


    btnSair?.addEventListener("click", () => {

        window.location.href = "./meulogin.html";

    });

}


// EVENTOS DOS FILTROS

function configurarEventosFiltros(): void {

    // Pesquisa em tempo real.
    campoBusca?.addEventListener("input", () => {

        aplicarFiltros();

    });


    // Limpar pesquisa.
    btnLimparBusca?.addEventListener("click", () => {

        if (campoBusca) {
            campoBusca.value = "";
        }

        aplicarFiltros();

    });


    // Abrir filtros.
    btnAbrirFiltros?.addEventListener("click", () => {

        abrirModalFiltros();

    });


    // Fechar filtros.
    btnFecharFiltros?.addEventListener("click", () => {

        fecharModalFiltros();

    });


    // Limpar filtros.
    btnLimparFiltros?.addEventListener("click", () => {

        limparFiltros();

    });


    // Aplicar filtros.
    btnAplicarFiltros?.addEventListener("click", (evento) => {

        evento.preventDefault();

        aplicarFiltros();

        fecharModalFiltros();

    });


    // Envio do formulário.
    formFiltros?.addEventListener("submit", (evento) => {

        evento.preventDefault();

        aplicarFiltros();

        fecharModalFiltros();

    });


    // Alteração da ordenação.
    ordenarPor?.addEventListener("change", () => {

        aplicarFiltros();

    });

}

// EVENTOS DOS MODAIS


function configurarEventosModal(): void {

    // Fechar detalhes.
    btnFecharModal?.addEventListener("click", () => {

        fecharModalDetalhes();

    });


    // Fechar detalhes clicando fora.
    modalDispensacao?.addEventListener("click", (evento) => {

        if (evento.target === modalDispensacao) {

            fecharModalDetalhes();

        }

    });


    // Fechar filtros clicando fora.
    modalFiltros?.addEventListener("click", (evento) => {

        if (evento.target === modalFiltros) {

            fecharModalFiltros();

        }

    });


    // Abre os detalhes da dispensação.
    tabelaDispensacoes?.addEventListener("click", (evento) => {

        const alvo = evento.target as HTMLElement;


        const botao = alvo.closest<HTMLButtonElement>(
            "[data-visualizar]"
        );


        if (!botao) {
            return;
        }


        const id = Number(botao.dataset.visualizar);

        abrirDetalhes(id);

    });

}


// EVENTOS DE EXPORTAÇÃO

function configurarEventosExportacao(): void {

    btnExportar?.addEventListener("click", abrirModalExportacao);
    btnFecharExportacao?.addEventListener("click", fecharModalExportacao);

    modalExportacao?.addEventListener("click", (evento) => {
        if (evento.target === modalExportacao) {
            fecharModalExportacao();
        }
    });

    btnExportarExcel?.addEventListener("click", () => {
        void executarExportacao(exportarExcel, btnExportarExcel);
    });

    btnExportarPdf?.addEventListener("click", () => {
        void executarExportacao(exportarPDF, btnExportarPdf);
    });

}

// ATUALIZAÇÃO AUTOMÁTICA


function configurarAtualizacaoAutomatica(): void {

    // Atualiza quando o usuário volta para a página.
    document.addEventListener("visibilitychange", () => {

        if (document.visibilityState === "visible") {

            carregarHistorico();

        }

    });


    // Atualiza quando outra aba altera o armazenamento.
    window.addEventListener("storage", () => {

        carregarHistorico();

    });


    // Permite que outras páginas solicitem uma atualização.
    window.addEventListener(
        "farmahosp:historico-atualizado",
        () => {

            carregarHistorico();

        }
    );

}

// INICIALIZAÇÃO


function iniciarHistorico(): void {

    configurarEventosFiltros();

    configurarEventosModal();

    configurarEventosExportacao();

    configurarMenuUsuario();

    configurarAtualizacaoAutomatica();

    carregarHistorico();

}


// Inicia quando o HTML estiver pronto.
if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        iniciarHistorico
    );

} else {

    iniciarHistorico();

}