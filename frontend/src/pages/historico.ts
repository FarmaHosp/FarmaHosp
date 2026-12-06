// ============================================================
// historico.ts - Página "Histórico de Dispensações" (FarmaHosp)
// Responsável por: pesquisar registros, aplicar filtros avançados,
// ordenar dispensações por data e valor e atualizar o contador
// de filtros ativos, calcular os indicadores (KPIs) do mês e exportar
// o relatório em Excel ou PDF. Os registros vêm do back-end (GET /dispensacoes).
// ============================================================

// ---------- 1) Referências aos elementos HTML ----------

// Modal de filtros
const modalFiltros = document.querySelector<HTMLDialogElement>(
    "#modal-filtros"
);

// Botões de controle do modal
const btnAbrirFiltros = document.querySelector<HTMLButtonElement>(
    "#btn-abrir-filtros"
);

const btnFecharFiltros = document.querySelector<HTMLButtonElement>(
    "#btn-fechar-filtros"
);

// Botões de limpeza
const btnLimparBusca = document.querySelector<HTMLButtonElement>(
    "#btn-limpar-busca"
);

const btnLimparFiltros = document.querySelector<HTMLButtonElement>(
    "#btn-limpar-filtros"
);

// Campo de pesquisa
const campoBusca = document.querySelector<HTMLInputElement>(
    "#busca"
);

// Formulário de filtros avançados
const formFiltros = document.querySelector<HTMLFormElement>(
    "#form-filtros"
);

// Filtros por data
const dataEspecifica = document.querySelector<HTMLInputElement>(
    "#data-especifica"
);

const dataInicial = document.querySelector<HTMLInputElement>(
    "#data-inicial"
);

const dataFinal = document.querySelector<HTMLInputElement>(
    "#data-final"
);

// Filtros por características da dispensação
const filtroAcao = document.querySelector<HTMLSelectElement>(
    "#filtro-acao"
);

const filtroSetor = document.querySelector<HTMLSelectElement>(
    "#filtro-setor"
);

const filtroResponsavel = document.querySelector<HTMLSelectElement>(
    "#filtro-responsavel"
);

// Ordenação dos registros
const ordenarPor = document.querySelector<HTMLSelectElement>(
    "#ordenar-por"
);

// Filtros por valor
const valorMinimo = document.querySelector<HTMLInputElement>(
    "#valor-minimo"
);

const valorMaximo = document.querySelector<HTMLInputElement>(
    "#valor-maximo"
);

// Corpo da tabela de dispensações
const tabelaDispensacoes = document.querySelector<HTMLTableSectionElement>(
    "#tabela-dispensacoes"
);

// Contador de filtros ativos
const contadorFiltros = document.querySelector<HTMLElement>(
    "#contador-filtros"
);


// ---------- 2) Validação dos elementos HTML ----------

// Verifica se todos os elementos necessários foram encontrados.
// Caso algum ID não exista no HTML, interrompe a execução e
// apresenta uma mensagem de erro no console.

if (
    !modalFiltros ||
    !btnAbrirFiltros ||
    !btnFecharFiltros ||
    !btnLimparBusca ||
    !btnLimparFiltros ||
    !campoBusca ||
    !formFiltros ||
    !dataEspecifica ||
    !dataInicial ||
    !dataFinal ||
    !filtroAcao ||
    !filtroSetor ||
    !filtroResponsavel ||
    !ordenarPor ||
    !valorMinimo ||
    !valorMaximo ||
    !tabelaDispensacoes ||
    !contadorFiltros
) {
    throw new Error(
        "Um ou mais elementos HTML não foram encontrados. Verifique os IDs."
    );
}


// ---------- 3) Organização dos elementos ----------

// Agrupa as referências em um único objeto.
// Facilita o acesso aos elementos durante a execução
// das funções de pesquisa, filtragem e ordenação.

const elementos = {
    modalFiltros,
    btnAbrirFiltros,
    btnFecharFiltros,
    btnLimparBusca,
    btnLimparFiltros,
    campoBusca,
    formFiltros,
    dataEspecifica,
    dataInicial,
    dataFinal,
    filtroAcao,
    filtroSetor,
    filtroResponsavel,
    ordenarPor,
    valorMinimo,
    valorMaximo,
    tabelaDispensacoes,
    contadorFiltros
};


// ---------- 4) Conversão de valores monetários ----------

// Converte valores monetários em números.
// Remove símbolos de moeda e separadores de milhar,
// substituindo a vírgula decimal por ponto.
//
// Exemplo:
// "R$ 1.250,50" -> 1250.50

function converterValor(valor: string): number {

    const valorLimpo = valor
        .replace(/[^\d,.-]/g, "")
        .replace(/\./g, "")
        .replace(",", ".");

    const numero = Number(valorLimpo);

    // Evita retornar valores inválidos.
    return Number.isFinite(numero) ? numero : 0;
}


// ---------- 5) Controle do modal de filtros ----------

// Abre o modal ao clicar no botão de filtros.
elementos.btnAbrirFiltros.addEventListener("click", () => {
    elementos.modalFiltros.showModal();
});

// Fecha o modal ao clicar no botão de fechar.
elementos.btnFecharFiltros.addEventListener("click", () => {
    elementos.modalFiltros.close();
});

// Fecha o modal quando o usuário clica fora de seu conteúdo.
// O fechamento acontece apenas quando o próprio dialog
// é o elemento que recebeu o clique.

elementos.modalFiltros.addEventListener("click", (event) => {

    if (event.target === elementos.modalFiltros) {
        elementos.modalFiltros.close();
    }
});


// ---------- 6) Contador de filtros ativos ----------

// Identifica quantos filtros avançados estão preenchidos.
// Atualiza o número exibido no contador e controla sua visibilidade.

function atualizarContadorFiltros(): void {

    // Reúne os valores dos filtros disponíveis.
    const filtrosAtivos = [
        elementos.dataEspecifica.value,
        elementos.dataInicial.value,
        elementos.dataFinal.value,
        elementos.filtroAcao.value,
        elementos.filtroSetor.value,
        elementos.filtroResponsavel.value,
        elementos.valorMinimo.value,
        elementos.valorMaximo.value
    ].filter(valor => valor !== "").length;

    // Atualiza o número de filtros ativos.
    elementos.contadorFiltros.textContent = String(filtrosAtivos);

    // Exibe o contador somente quando existe algum filtro preenchido.
    elementos.contadorFiltros.style.display =
        filtrosAtivos > 0 ? "inline-flex" : "none";
}


// ---------- 7) Ordenação dos registros ----------

// Organiza as dispensações conforme o critério selecionado.
// A ordenação pode considerar data, valor ou ordem original.

function ordenarRegistros(): void {

    // Converte as linhas da tabela em um array.
    const registros = Array.from(
        elementos.tabelaDispensacoes.rows
    );

    // Obtém o critério escolhido pelo usuário.
    const criterio = elementos.ordenarPor.value;

    // Salva a posição original de cada registro.
    // Isso permite restaurar a ordem inicial posteriormente.

    registros.forEach((registro, indice) => {

        if (registro.dataset.ordemOriginal === undefined) {
            registro.dataset.ordemOriginal = String(indice);
        }
    });

    // Compara os registros conforme o critério selecionado.

    registros.sort((a, b) => {

        // Obtém as datas armazenadas nos atributos data-*.
        const dataA = a.dataset.dataHora ?? "";
        const dataB = b.dataset.dataHora ?? "";

        // Converte os valores monetários para números.
        const valorA = converterValor(a.dataset.valor ?? "0");
        const valorB = converterValor(b.dataset.valor ?? "0");

        switch (criterio) {

            // Mais recentes primeiro.
            case "data-recente":
                return dataB.localeCompare(dataA);

            // Mais antigas primeiro.
            case "data-antiga":
                return dataA.localeCompare(dataB);

            // Maior valor primeiro.
            case "valor-maior":
                return valorB - valorA;

            // Menor valor primeiro.
            case "valor-menor":
                return valorA - valorB;

            // Restaura a ordem original.
            default:
                return Number(a.dataset.ordemOriginal) -
                    Number(b.dataset.ordemOriginal);
        }
    });

    // Reorganiza as linhas da tabela conforme a nova ordem.
    registros.forEach(registro => {
        elementos.tabelaDispensacoes.appendChild(registro);
    });
}


// ---------- 8) Aplicação da pesquisa e dos filtros ----------

// Analisa cada registro da tabela e verifica se ele corresponde
// simultaneamente à pesquisa e aos filtros selecionados.
//
// Os registros que não atendem aos critérios são ocultados,
// sem serem removidos da tabela.

function aplicarFiltros(): void {

    // Texto digitado na barra de pesquisa.
    const pesquisa = elementos.campoBusca.value
        .trim()
        .toLocaleLowerCase("pt-BR");

    // Obtém os critérios de data.
    const dataExata = elementos.dataEspecifica.value;
    const inicio = elementos.dataInicial.value;
    const fim = elementos.dataFinal.value;

    // Obtém os critérios de classificação.
    const acao = elementos.filtroAcao.value;
    const setor = elementos.filtroSetor.value;
    const responsavel = elementos.filtroResponsavel.value;

    // Converte os valores mínimo e máximo.
    // Quando não estão preenchidos, utiliza null.

    const minimo = elementos.valorMinimo.value
        ? Number(elementos.valorMinimo.value)
        : null;

    const maximo = elementos.valorMaximo.value
        ? Number(elementos.valorMaximo.value)
        : null;

    // Percorre todas as linhas da tabela.
    const registros = elementos.tabelaDispensacoes.rows;

    for (const registro of registros) {

        // Obtém as informações armazenadas na linha.
        const texto = `${registro.textContent ?? ""} ${registro.dataset.busca ?? ""}`
            .toLocaleLowerCase("pt-BR");

        const data = registro.dataset.data ?? "";
        const acaoRegistro = registro.dataset.acao ?? "";
        const setorRegistro = registro.dataset.setor ?? "";
        const responsavelRegistro = registro.dataset.responsavel ?? "";

        // Obtém o valor monetário do registro.
        const valorRegistro = converterValor(
            registro.dataset.valor ?? "0"
        );


        // Verifica se o registro corresponde a cada critério.

        const correspondePesquisa =
            texto.includes(pesquisa);

        const correspondeDataExata =
            !dataExata || data === dataExata;

        const correspondeInicio =
            !inicio || data >= inicio;

        const correspondeFim =
            !fim || data <= fim;

        const correspondeAcao =
            !acao || acaoRegistro === acao;

        const correspondeSetor =
            !setor || setorRegistro === setor;

        const correspondeResponsavel =
            !responsavel || responsavelRegistro === responsavel;

        const correspondeMinimo =
            minimo === null || valorRegistro >= minimo;

        const correspondeMaximo =
            maximo === null || valorRegistro <= maximo;


        // O registro precisa atender a todos os critérios
        // para permanecer visível na tabela.

        const correspondeTodosFiltros =
            correspondePesquisa &&
            correspondeDataExata &&
            correspondeInicio &&
            correspondeFim &&
            correspondeAcao &&
            correspondeSetor &&
            correspondeResponsavel &&
            correspondeMinimo &&
            correspondeMaximo;

        // Oculta os registros que não correspondem aos filtros.
        registro.hidden = !correspondeTodosFiltros;
    }

    // Atualiza a ordem dos registros, o contador de filtros e a quantidade exibida.
    ordenarRegistros();
    atualizarContadorFiltros();
    atualizarQuantidadeVisivel();
}


// ---------- 9) Pesquisa em tempo real ----------

// Aplica os filtros automaticamente enquanto o usuário digita.
// Também controla a visibilidade do botão de limpar pesquisa.

elementos.campoBusca.addEventListener("input", () => {

    aplicarFiltros();

    elementos.btnLimparBusca.style.display =
        elementos.campoBusca.value.length > 0
            ? "block"
            : "none";
});


// ---------- 10) Limpeza da pesquisa ----------

// Apaga o texto digitado na barra de pesquisa.
// Em seguida, reaplica os filtros para atualizar a tabela.

elementos.btnLimparBusca.addEventListener("click", () => {

    elementos.campoBusca.value = "";

    // Esconde o botão de limpar pesquisa.
    elementos.btnLimparBusca.style.display = "none";

    // Atualiza os registros exibidos.
    aplicarFiltros();
});


// ---------- 11) Validação e aplicação dos filtros avançados ----------

// Executa quando o formulário de filtros é enviado.
// Antes de aplicar os critérios, verifica se as datas
// e os valores monetários foram preenchidos corretamente.

elementos.formFiltros.addEventListener("submit", (event) => {

    // Impede o envio tradicional do formulário.
    event.preventDefault();


    // Validação do intervalo de datas.

    // A data inicial não pode ser posterior à data final.
    if (
        elementos.dataInicial.value &&
        elementos.dataFinal.value &&
        elementos.dataInicial.value > elementos.dataFinal.value
    ) {

        // Apresenta uma mensagem de validação no campo.
        elementos.dataFinal.setCustomValidity(
            "A data final deve ser posterior à data inicial."
        );

        elementos.dataFinal.reportValidity();

        // Remove a mensagem personalizada após apresentá-la.
        elementos.dataFinal.setCustomValidity("");

        return;
    }


    // Validação do intervalo de valores.

    // O valor mínimo não pode ser maior que o valor máximo.
    if (
        elementos.valorMinimo.value &&
        elementos.valorMaximo.value &&
        Number(elementos.valorMinimo.value) >
        Number(elementos.valorMaximo.value)
    ) {

        // Apresenta uma mensagem de validação no campo.
        elementos.valorMaximo.setCustomValidity(
            "O valor máximo deve ser maior que o valor mínimo."
        );

        elementos.valorMaximo.reportValidity();

        // Remove a mensagem personalizada após apresentá-la.
        elementos.valorMaximo.setCustomValidity("");

        return;
    }


    // Aplica os filtros após todas as validações.
    aplicarFiltros();

    // Fecha o modal após a aplicação.
    elementos.modalFiltros.close();
});


// ---------- 12) Limpeza dos filtros avançados ----------

// Restaura todos os campos de filtragem para seus valores iniciais.
// Depois, atualiza a tabela para exibir os registros novamente.

elementos.btnLimparFiltros.addEventListener("click", () => {

    // Limpa os filtros de data.
    elementos.dataEspecifica.value = "";
    elementos.dataInicial.value = "";
    elementos.dataFinal.value = "";

    // Limpa os filtros de classificação.
    elementos.filtroAcao.value = "";
    elementos.filtroSetor.value = "";
    elementos.filtroResponsavel.value = "";

    // Restaura a ordenação original.
    elementos.ordenarPor.value = "";

    // Limpa os valores monetários.
    elementos.valorMinimo.value = "";
    elementos.valorMaximo.value = "";

    // Reaplica os critérios sem os filtros anteriores.
    aplicarFiltros();
});

// ---------- 13) Dados do back-end (GET /dispensacoes) ----------

const HIST_API_BASE: string = "https://farmahosp-bh74.onrender.com";

// Uma linha do histórico, como o back-end envia: UMA LINHA POR ITEM dispensado
interface LinhaHistoricoAPI {
    dispensacao_id: number;
    prescricao_id: number;
    leito_id: number;
    data_hora: string; // "DD/MM/YYYY, HH:MM:SS"
    funcionario_nome: string;
    funcionario_matricula: string;
    medicamento_nome: string;
    quantidade: number;
    preco_unitario: string | number;
    valor_total: string | number;
}

// Nomes dos setores enviados pelo back-end (enum SetorEnfermaria)
const HIST_NOMES_SETOR: Record<string, string> = {
    UTI_ADULTO: "UTI Adulto",
    CLINICA_MEDICA: "Clínica Médica",
    EMFERMARIA: "Enfermaria",
    ENFERMARIA: "Enfermaria"
};

interface ItemDispensado {
    nome: string;
    quantidade: number;
    precoUnitario: number;
}

// Uma dispensação (as linhas do back-end com o mesmo dispensacao_id viram uma só)
interface Dispensacao {
    id: number;
    prescricaoId: number;
    setor: string;
    leito: string;
    paciente: string;
    itens: ItemDispensado[];
    valorTotal: number;
    dataHora: string; // "2026-12-04T09:35:00"
    responsavel: string;
    matricula: string;
    acao: string;
}

// Dados da prescrição de cada dispensação (o histórico não traz setor nem paciente)
interface InfoPrescricao {
    setor: string;
    paciente: string;
}

const tabela = document.querySelector<HTMLTableSectionElement>(
    "#tabela-dispensacoes"
);

const quantidadeRegistros = document.querySelector<HTMLElement>(
    "#quantidade-registros"
);

// Lista usada pelo botão "Visualizar"
let dispensacoesCarregadas: Dispensacao[] = [];

// Formata os valores para Real brasileiro
function formatarMoeda(valor: number): string {
    return valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// Formata a data e o horário ("2026-12-04T09:35:00" -> "04/12/2026 09:35")
function formatarData(data: string): string {
    const data_ = new Date(data);

    if (Number.isNaN(data_.getTime())) return "—";

    return data_.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// "04/12/2026, 09:35:00" (formato do back-end) -> "2026-12-04T09:35:00"
function converterDataDoBackend(texto: string): string {
    const partes = /^(\d{2})\/(\d{2})\/(\d{4}),?\s*(\d{2}):(\d{2}):(\d{2})$/.exec(texto.trim());

    if (!partes) return "";

    const [, dia, mes, ano, hora, minuto, segundo] = partes;
    return `${ano}-${mes}-${dia}T${hora}:${minuto}:${segundo}`;
}

// Junta as linhas do back-end (uma por item) em uma dispensação cada
function agruparDispensacoes(
    linhas: LinhaHistoricoAPI[],
    prescricoes: Map<number, InfoPrescricao>
): Dispensacao[] {

    const porId = new Map<number, Dispensacao>();

    linhas.forEach((linha) => {

        let dispensacao = porId.get(linha.dispensacao_id);

        if (!dispensacao) {
            const prescricao = prescricoes.get(Number(linha.prescricao_id));

            dispensacao = {
                id: Number(linha.dispensacao_id),
                prescricaoId: Number(linha.prescricao_id),
                setor: prescricao?.setor ?? "—",
                leito: `Leito ${String(linha.leito_id).padStart(2, "0")}`,
                paciente: prescricao?.paciente ?? "—",
                itens: [],
                valorTotal: Number(linha.valor_total) || 0,
                dataHora: converterDataDoBackend(String(linha.data_hora ?? "")),
                responsavel: linha.funcionario_nome,
                matricula: linha.funcionario_matricula,
                acao: "dispensacao"
            };

            porId.set(linha.dispensacao_id, dispensacao);
        }

        dispensacao.itens.push({
            nome: linha.medicamento_nome,
            quantidade: Number(linha.quantidade) || 0,
            precoUnitario: Number(linha.preco_unitario) || 0
        });
    });

    // O back-end já envia do mais recente para o mais antigo
    return Array.from(porId.values());
}

// Cria uma célula de tabela com texto (textContent: nada do back-end é interpretado como HTML)
function criarCelula(texto: string, pequeno?: string, forte: boolean = false): HTMLTableCellElement {
    const td = document.createElement("td");

    if (forte) {
        const strong = document.createElement("strong");
        strong.textContent = texto;
        td.appendChild(strong);
    } else {
        td.append(texto);
    }

    if (pequeno) {
        const small = document.createElement("small");
        small.textContent = pequeno;
        td.appendChild(small);
    }

    return td;
}

// Código exibido da dispensação: "DSP-2026-001"
function codigoDaDispensacao(registro: Dispensacao): string {
    const ano = registro.dataHora.slice(0, 4) || "----";
    return `DSP-${ano}-${String(registro.id).padStart(3, "0")}`;
}

// Insere os registros na tabela
function renderizarTabela(registros: Dispensacao[]): void {

    if (!tabela || !quantidadeRegistros) return;

    tabela.innerHTML = "";

    registros.forEach((registro) => {

        const linha = document.createElement("tr");

        // Dados lidos pelos filtros, pela ordenação, pela pesquisa e pela exportação
        linha.dataset.id = String(registro.id);
        linha.dataset.data = registro.dataHora.slice(0, 10);
        linha.dataset.dataHora = registro.dataHora;
        linha.dataset.acao = registro.acao;
        linha.dataset.setor = registro.setor;
        linha.dataset.responsavel = registro.responsavel;
        linha.dataset.valor = formatarMoeda(registro.valorTotal);
        linha.dataset.busca = [
            registro.paciente,
            registro.matricula,
            `prescrição ${registro.prescricaoId}`,
            ...registro.itens.map((item) => item.nome)
        ].join(" ");

        const quantidadeItens = new Set(
            registro.itens.map((item) => item.nome.trim().toLowerCase())
        ).size;

        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "btn-detalhes";
        botao.dataset.id = String(registro.id);
        botao.textContent = "Visualizar";

        const celulaBotao = document.createElement("td");
        celulaBotao.appendChild(botao);

        linha.append(
            criarCelula(codigoDaDispensacao(registro), undefined, true),
            criarCelula(registro.setor, registro.leito),
            criarCelula(`${quantidadeItens} ${quantidadeItens === 1 ? "item" : "itens"}`),
            criarCelula(formatarMoeda(registro.valorTotal), undefined, true),
            criarCelula(formatarData(registro.dataHora)),
            criarCelula(registro.responsavel, registro.matricula),
            celulaBotao
        );

        tabela.appendChild(linha);
    });
}

// Mostra quantos registros estão visíveis (depois da pesquisa e dos filtros)
function atualizarQuantidadeVisivel(): void {

    if (!tabela || !quantidadeRegistros) return;

    const visiveis = Array.from(tabela.rows).filter((linha) => !linha.hidden).length;

    quantidadeRegistros.textContent =
        `${visiveis} ${visiveis === 1 ? "registro encontrado" : "registros encontrados"}`;
}

// Troca as opções de um filtro (mantém a primeira, "Todos") pelas que existem nos dados do back-end
function preencherFiltro(
    select: HTMLSelectElement,
    opcoes: { valor: string; texto: string }[]
): void {

    const valorAtual = select.value;

    while (select.options.length > 1) {
        select.remove(1);
    }

    opcoes.forEach((opcao) => {
        select.add(new Option(opcao.texto, opcao.valor));
    });

    // Mantém a seleção se ela ainda existe
    select.value = opcoes.some((opcao) => opcao.valor === valorAtual) ? valorAtual : "";
}

// Preenche os filtros "Ação", "Setor" e "Responsável" com o que realmente existe no histórico
function preencherFiltrosComDados(registros: Dispensacao[]): void {

    preencherFiltro(elementos.filtroAcao, [{ valor: "dispensacao", texto: "Dispensação" }]);

    const setores = Array.from(new Set(registros.map((r) => r.setor))).sort((a, b) => a.localeCompare(b, "pt-BR"));
    preencherFiltro(elementos.filtroSetor, setores.map((setor) => ({ valor: setor, texto: setor })));

    const responsaveis = Array.from(new Set(registros.map((r) => r.responsavel))).sort((a, b) => a.localeCompare(b, "pt-BR"));
    preencherFiltro(elementos.filtroResponsavel, responsaveis.map((nome) => ({ valor: nome, texto: nome })));
}

// Busca no back-end: histórico de dispensações + prescrições (para saber setor e paciente)
async function carregarHistorico(): Promise<void> {

    if (!tabela || !quantidadeRegistros) return;

    try {
        const [respostaHistorico, respostaPrescricoes] = await Promise.all([
            fetch(`${HIST_API_BASE}/dispensacoes`),
            fetch(`${HIST_API_BASE}/prescricoes`)
        ]);

        if (!respostaHistorico.ok) {
            throw new Error(`Falha ao listar dispensações (status ${respostaHistorico.status}).`);
        }

        const linhas = (await respostaHistorico.json()) as LinhaHistoricoAPI[];

        // Se a lista de prescrições falhar, o histórico aparece mesmo assim (setor e paciente ficam como "—")
        const prescricoes = new Map<number, InfoPrescricao>();

        if (respostaPrescricoes.ok) {
            const lista = (await respostaPrescricoes.json()) as Record<string, unknown>[];

            lista.forEach((p) => {
                const codigoSetor = String(p.setor ?? "").trim().toUpperCase();

                prescricoes.set(Number(p.id), {
                    setor: HIST_NOMES_SETOR[codigoSetor] ?? (codigoSetor || "—"),
                    paciente: String(p.paciente ?? "").trim() || "—"
                });
            });
        }

        dispensacoesCarregadas = agruparDispensacoes(Array.isArray(linhas) ? linhas : [], prescricoes);

        renderizarTabela(dispensacoesCarregadas);
        preencherFiltrosComDados(dispensacoesCarregadas);
        atualizarKpis(dispensacoesCarregadas);

        // Reaplica pesquisa, filtros e ordenação escolhidos pelo usuário
        aplicarFiltros();

    } catch (erro) {
        console.error(erro);
        tabela.innerHTML = "";
        mostrarKpisIndisponiveis();
        quantidadeRegistros.textContent =
            "Não foi possível carregar o histórico. Verifique a conexão e recarregue a página.";
    }
}


// ---------- 14) Botão "Visualizar": detalhes da dispensação ----------

// Janela criada pelo próprio código (não depende do HTML)
const janelaDetalhes = document.createElement("dialog");
janelaDetalhes.style.padding = "1.25rem";
janelaDetalhes.style.maxWidth = "min(640px, 92vw)";
document.body.appendChild(janelaDetalhes);

janelaDetalhes.addEventListener("click", (event) => {
    if (event.target === janelaDetalhes) janelaDetalhes.close();
});

function mostrarDetalhes(registro: Dispensacao): void {

    janelaDetalhes.innerHTML = "";

    const titulo = document.createElement("h2");
    titulo.textContent = `Dispensação ${codigoDaDispensacao(registro)}`;

    const resumo = document.createElement("p");
    resumo.textContent =
        `${registro.setor} · ${registro.leito} · Paciente: ${registro.paciente} · ` +
        `${formatarData(registro.dataHora)} · Responsável: ${registro.responsavel} (${registro.matricula}) · ` +
        `Prescrição nº ${registro.prescricaoId}`;

    const tabelaItens = document.createElement("table");
    tabelaItens.style.width = "100%";

    const cabecalho = tabelaItens.createTHead().insertRow();
    ["Medicamento", "Qtd.", "Preço unit.", "Subtotal"].forEach((rotulo) => {
        const th = document.createElement("th");
        th.textContent = rotulo;
        th.style.textAlign = "left";
        cabecalho.appendChild(th);
    });

    const corpo = tabelaItens.createTBody();
    registro.itens.forEach((item) => {
        const linha = corpo.insertRow();
        linha.insertCell().textContent = item.nome;
        linha.insertCell().textContent = String(item.quantidade);
        linha.insertCell().textContent = formatarMoeda(item.precoUnitario);
        linha.insertCell().textContent = formatarMoeda(item.quantidade * item.precoUnitario);
    });

    const total = document.createElement("p");
    const forte = document.createElement("strong");
    forte.textContent = `Total: ${formatarMoeda(registro.valorTotal)}`;
    total.appendChild(forte);

    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.textContent = "Fechar";
    fechar.addEventListener("click", () => janelaDetalhes.close());

    janelaDetalhes.append(titulo, resumo, tabelaItens, total, fechar);
    janelaDetalhes.showModal();
}

elementos.tabelaDispensacoes.addEventListener("click", (event) => {

    const botao = (event.target as HTMLElement).closest<HTMLButtonElement>(".btn-detalhes");

    if (!botao) return;

    const registro = dispensacoesCarregadas.find((r) => String(r.id) === botao.dataset.id);

    if (registro) mostrarDetalhes(registro);
});


// ---------- 15) Indicadores (KPIs) ----------

// Cartões do topo da página.
// Os três primeiros indicadores consideram apenas o MÊS ATUAL e
// não mudam com a pesquisa/filtros (o rótulo diz "no mês").

const kpiTotal = document.querySelector<HTMLElement>("#total-dispensacoes");
const kpiValor = document.querySelector<HTMLElement>("#valor-movimentado");
const kpiMedia = document.querySelector<HTMLElement>("#media-dispensacao");
const kpiSetor = document.querySelector<HTMLElement>("#setor-maior-saida");

interface ResumoDispensacoes {
    total: number;
    valorTotal: number;
    media: number;
    setorMaiorSaida: string;
}

// Calcula os indicadores de uma lista de dispensações.
// Também é usada no relatório exportado (aí, só com os registros filtrados).
function calcularResumo(registros: Dispensacao[]): ResumoDispensacoes {

    const total = registros.length;
    const valorTotal = registros.reduce((soma, r) => soma + r.valorTotal, 0);

    // Soma o valor movimentado por setor (ignora registros sem setor "—")
    const valorPorSetor = new Map<string, number>();

    registros.forEach((r) => {
        if (r.setor === "—") return;
        valorPorSetor.set(r.setor, (valorPorSetor.get(r.setor) ?? 0) + r.valorTotal);
    });

    let setorMaiorSaida = "---";
    let maiorValor = -1;

    valorPorSetor.forEach((valor, setor) => {
        if (valor > maiorValor) {
            maiorValor = valor;
            setorMaiorSaida = setor;
        }
    });

    return {
        total,
        valorTotal,
        media: total > 0 ? valorTotal / total : 0,
        setorMaiorSaida
    };
}

// "2026-12" (ano e mês de hoje, no mesmo formato de dataHora)
function chaveDoMesAtual(): string {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
}

// Escreve os indicadores do mês atual nos cartões
function atualizarKpis(registros: Dispensacao[]): void {

    const mes = chaveDoMesAtual();
    const doMes = registros.filter((r) => r.dataHora.slice(0, 7) === mes);
    const resumo = calcularResumo(doMes);

    if (kpiTotal) kpiTotal.textContent = resumo.total.toLocaleString("pt-BR");
    if (kpiValor) kpiValor.textContent = formatarMoeda(resumo.valorTotal);
    if (kpiMedia) kpiMedia.textContent = formatarMoeda(resumo.media);
    if (kpiSetor) kpiSetor.textContent = resumo.setorMaiorSaida;
}

// Quando o histórico não pôde ser carregado
function mostrarKpisIndisponiveis(): void {
    [kpiTotal, kpiValor, kpiMedia, kpiSetor].forEach((kpi) => {
        if (kpi) kpi.textContent = "—";
    });
}


// ---------- 16) Exportação do relatório (Excel e PDF) ----------

// O relatório contém os registros que estão VISÍVEIS na tabela,
// ou seja, respeita a pesquisa, os filtros e a ordenação atuais.
//
// As bibliotecas são carregadas só quando o usuário escolhe o formato
// (não pesam no carregamento da página):
//   - SheetJS (xlsx)            -> arquivo Excel
//   - jsPDF + jsPDF-AutoTable   -> arquivo PDF

const btnExportar = document.querySelector<HTMLButtonElement>("#btn-exportar");

type FormatoExportacao = "xlsx" | "pdf";

const CDN_XLSX: string = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm";
const CDN_JSPDF: string = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm";
const CDN_AUTOTABLE: string = "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/+esm";

const FORMATO_MOEDA_EXCEL: string = '"R$" #,##0.00';

// Importa uma biblioteca (módulo ES) a partir de uma URL
async function carregarBiblioteca(url: string): Promise<any> {
    return import(url);
}

// Registros que aparecem na tabela agora, na ordem em que aparecem
function obterRegistrosVisiveis(): Dispensacao[] {

    const porId = new Map<string, Dispensacao>(
        dispensacoesCarregadas.map((r) => [String(r.id), r])
    );

    return Array.from(elementos.tabelaDispensacoes.rows)
        .filter((linha) => !linha.hidden)
        .map((linha) => porId.get(linha.dataset.id ?? ""))
        .filter((r): r is Dispensacao => r !== undefined);
}

// "2026-12-04" -> "04/12/2026"
function dataIsoParaBr(dataIso: string): string {
    return dataIso.split("-").reverse().join("/");
}

// Descreve a pesquisa e os filtros ativos (vai no cabeçalho do relatório)
function obterFiltrosAtivos(): string[] {

    const filtros: string[] = [];

    const pesquisa = elementos.campoBusca.value.trim();
    if (pesquisa) filtros.push(`Pesquisa: "${pesquisa}"`);

    if (elementos.dataEspecifica.value) {
        filtros.push(`Data: ${dataIsoParaBr(elementos.dataEspecifica.value)}`);
    }

    if (elementos.dataInicial.value) {
        filtros.push(`A partir de: ${dataIsoParaBr(elementos.dataInicial.value)}`);
    }

    if (elementos.dataFinal.value) {
        filtros.push(`Até: ${dataIsoParaBr(elementos.dataFinal.value)}`);
    }

    if (elementos.filtroAcao.value) {
        filtros.push(`Ação: ${elementos.filtroAcao.selectedOptions[0]?.text ?? elementos.filtroAcao.value}`);
    }

    if (elementos.filtroSetor.value) {
        filtros.push(`Setor: ${elementos.filtroSetor.value}`);
    }

    if (elementos.filtroResponsavel.value) {
        filtros.push(`Responsável: ${elementos.filtroResponsavel.value}`);
    }

    if (elementos.valorMinimo.value) {
        filtros.push(`Valor mínimo: ${formatarMoeda(Number(elementos.valorMinimo.value))}`);
    }

    if (elementos.valorMaximo.value) {
        filtros.push(`Valor máximo: ${formatarMoeda(Number(elementos.valorMaximo.value))}`);
    }

    return filtros;
}

// "Dipirona (10 un.); Soro (2 un.)"
function itensEmTexto(registro: Dispensacao): string {
    return registro.itens
        .map((item) => `${item.nome} (${item.quantidade} un.)`)
        .join("; ");
}

// "historico-dispensacoes-2026-12-06.xlsx"
function nomeDoArquivo(extensao: string): string {
    const hoje = new Date();
    const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    return `historico-dispensacoes-${dia}.${extensao}`;
}

// Baixa um arquivo gerado no navegador
function baixarArquivo(conteudo: Blob, nome: string): void {
    const url = URL.createObjectURL(conteudo);
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Aplica o formato "R$" às células de uma coluna do Excel
function formatarColunaMoeda(
    XLSX: any,
    aba: any,
    coluna: number,
    primeiraLinha: number,
    ultimaLinha: number
): void {
    for (let linha = primeiraLinha; linha <= ultimaLinha; linha++) {
        const celula = aba[XLSX.utils.encode_cell({ r: linha, c: coluna })];
        if (celula) celula.z = FORMATO_MOEDA_EXCEL;
    }
}

// ----- Excel (.xlsx): 3 abas (Resumo, Dispensações, Itens) -----

async function exportarExcel(registros: Dispensacao[]): Promise<void> {

    const modulo = await carregarBiblioteca(CDN_XLSX);
    const XLSX = modulo.default ?? modulo;

    const resumo = calcularResumo(registros);
    const filtros = obterFiltrosAtivos();

    // Aba 1: Resumo
    const abaResumo = XLSX.utils.aoa_to_sheet([
        ["FarmaHosp - Histórico de dispensações"],
        ["Gerado em", new Date().toLocaleString("pt-BR")],
        ["Filtros aplicados", filtros.length > 0 ? filtros.join(" | ") : "Nenhum"],
        [],
        ["Indicador", "Valor"],
        ["Dispensações", resumo.total],
        ["Valor movimentado", resumo.valorTotal],
        ["Média por dispensação", resumo.media],
        ["Setor com maior saída", resumo.setorMaiorSaida]
    ]);
    formatarColunaMoeda(XLSX, abaResumo, 1, 6, 7);
    abaResumo["!cols"] = [{ wch: 24 }, { wch: 60 }];

    // Aba 2: uma linha por dispensação
    const linhasDispensacoes: (string | number)[][] = [
        [
            "Registro", "Setor", "Leito", "Paciente", "Prescrição",
            "Itens", "Valor total", "Data e hora", "Responsável", "Matrícula"
        ],
        ...registros.map((r) => [
            codigoDaDispensacao(r),
            r.setor,
            r.leito,
            r.paciente,
            r.prescricaoId,
            itensEmTexto(r),
            r.valorTotal,
            formatarData(r.dataHora),
            r.responsavel,
            r.matricula
        ]),
        ["Total", "", "", "", "", "", resumo.valorTotal, "", "", ""]
    ];
    const abaDispensacoes = XLSX.utils.aoa_to_sheet(linhasDispensacoes);
    formatarColunaMoeda(XLSX, abaDispensacoes, 6, 1, linhasDispensacoes.length - 1);
    abaDispensacoes["!cols"] = [
        { wch: 15 }, { wch: 18 }, { wch: 10 }, { wch: 24 }, { wch: 11 },
        { wch: 60 }, { wch: 14 }, { wch: 18 }, { wch: 24 }, { wch: 12 }
    ];

    // Aba 3: uma linha por medicamento dispensado
    const linhasItens: (string | number)[][] = [
        [
            "Registro", "Data e hora", "Setor", "Paciente",
            "Medicamento", "Quantidade", "Preço unitário", "Subtotal"
        ]
    ];

    registros.forEach((r) => {
        r.itens.forEach((item) => {
            linhasItens.push([
                codigoDaDispensacao(r),
                formatarData(r.dataHora),
                r.setor,
                r.paciente,
                item.nome,
                item.quantidade,
                item.precoUnitario,
                item.quantidade * item.precoUnitario
            ]);
        });
    });

    const abaItens = XLSX.utils.aoa_to_sheet(linhasItens);
    formatarColunaMoeda(XLSX, abaItens, 6, 1, linhasItens.length - 1);
    formatarColunaMoeda(XLSX, abaItens, 7, 1, linhasItens.length - 1);
    abaItens["!cols"] = [
        { wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 24 },
        { wch: 30 }, { wch: 12 }, { wch: 15 }, { wch: 15 }
    ];

    const planilha = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(planilha, abaResumo, "Resumo");
    XLSX.utils.book_append_sheet(planilha, abaDispensacoes, "Dispensações");
    XLSX.utils.book_append_sheet(planilha, abaItens, "Itens");

    const bytes = XLSX.write(planilha, { bookType: "xlsx", type: "array" });

    baixarArquivo(
        new Blob([bytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        }),
        nomeDoArquivo("xlsx")
    );
}

// ----- PDF: relatório em A4 paisagem -----

async function exportarPdf(registros: Dispensacao[]): Promise<void> {

    const [moduloPdf, moduloTabela] = await Promise.all([
        carregarBiblioteca(CDN_JSPDF),
        carregarBiblioteca(CDN_AUTOTABLE)
    ]);

    const JsPDF = moduloPdf.jsPDF ?? moduloPdf.default?.jsPDF ?? moduloPdf.default;
    const autoTable = moduloTabela.default ?? moduloTabela.autoTable;

    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const larguraPagina: number = doc.internal.pageSize.getWidth();
    const alturaPagina: number = doc.internal.pageSize.getHeight();
    const margem = 14;

    // A fonte padrão do PDF não tem o travessão "—"
    const limpar = (texto: string): string => texto.replace(/—/g, "-");

    const resumo = calcularResumo(registros);
    const filtros = obterFiltrosAtivos();

    // Cabeçalho do relatório
    doc.setFontSize(16);
    doc.text("FarmaHosp - Histórico de dispensações", margem, 16);

    doc.setFontSize(9);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, margem, 22);

    const textoFiltros: string[] = doc.splitTextToSize(
        `Filtros aplicados: ${filtros.length > 0 ? filtros.join(" | ") : "nenhum"}`,
        larguraPagina - margem * 2
    );
    doc.text(textoFiltros, margem, 27);

    let y = 27 + textoFiltros.length * 4.5;

    doc.setFontSize(10);
    doc.text(
        limpar(
            `Dispensações: ${resumo.total}   |   Valor movimentado: ${formatarMoeda(resumo.valorTotal)}   |   ` +
            `Média: ${formatarMoeda(resumo.media)}   |   Setor com maior saída: ${resumo.setorMaiorSaida}`
        ),
        margem,
        y + 2
    );

    y += 7;

    // Tabela
    autoTable(doc, {
        startY: y,
        margin: { left: margem, right: margem, bottom: 14 },
        head: [["Registro", "Setor / leito", "Paciente", "Itens", "Valor total", "Data e hora", "Responsável"]],
        body: registros.map((r) => [
            codigoDaDispensacao(r),
            limpar(`${r.setor} / ${r.leito}`),
            limpar(r.paciente),
            limpar(itensEmTexto(r)),
            formatarMoeda(r.valorTotal),
            limpar(formatarData(r.dataHora)),
            limpar(`${r.responsavel} (${r.matricula})`)
        ]),
        foot: [[
            { content: "Total", colSpan: 4, styles: { halign: "right" } },
            formatarMoeda(resumo.valorTotal),
            { content: "", colSpan: 2 }
        ]],
        styles: { fontSize: 8, cellPadding: 2, valign: "top" },
        headStyles: { fillColor: [30, 64, 115], textColor: 255 },
        footStyles: { fillColor: [235, 238, 243], textColor: 20, fontStyle: "bold" },
        columnStyles: {
            3: { cellWidth: 75 },
            4: { halign: "right", cellWidth: 26 }
        }
    });

    // Numeração das páginas
    const totalPaginas: number = doc.getNumberOfPages();

    doc.setFontSize(8);

    for (let pagina = 1; pagina <= totalPaginas; pagina++) {
        doc.setPage(pagina);
        doc.text(
            `Página ${pagina} de ${totalPaginas}`,
            larguraPagina - margem,
            alturaPagina - 7,
            { align: "right" }
        );
    }

    doc.save(nomeDoArquivo("pdf"));
}

// ----- Janela para escolher o formato -----

// Janela criada pelo próprio código (não depende do HTML)
const janelaExportar = document.createElement("dialog");
janelaExportar.style.padding = "1.25rem";
janelaExportar.style.maxWidth = "min(420px, 92vw)";
document.body.appendChild(janelaExportar);

janelaExportar.addEventListener("click", (event) => {
    if (event.target === janelaExportar) janelaExportar.close();
});

function criarBotaoExportacao(texto: string): HTMLButtonElement {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = texto;
    return botao;
}

function abrirJanelaExportacao(): void {

    const registros = obterRegistrosVisiveis();

    if (registros.length === 0) {
        alert("Não há registros para exportar com a pesquisa e os filtros atuais.");
        return;
    }

    janelaExportar.innerHTML = "";

    const titulo = document.createElement("h2");
    titulo.textContent = "Exportar relatório";

    const descricao = document.createElement("p");
    descricao.textContent =
        `${registros.length} ${registros.length === 1 ? "registro será incluído" : "registros serão incluídos"} ` +
        "no relatório (de acordo com a pesquisa e os filtros atuais). Escolha o formato:";

    const status = document.createElement("p");
    status.setAttribute("role", "status");

    const acoes = document.createElement("div");
    acoes.style.display = "flex";
    acoes.style.flexWrap = "wrap";
    acoes.style.gap = "0.5rem";

    const botaoExcel = criarBotaoExportacao("Excel (.xlsx)");
    const botaoPdf = criarBotaoExportacao("PDF");
    const botaoCancelar = criarBotaoExportacao("Cancelar");

    const gerar = async (formato: FormatoExportacao): Promise<void> => {

        botaoExcel.disabled = true;
        botaoPdf.disabled = true;
        status.textContent = "Gerando relatório...";

        try {
            if (formato === "xlsx") {
                await exportarExcel(registros);
            } else {
                await exportarPdf(registros);
            }

            janelaExportar.close();

        } catch (erro) {
            console.error(erro);
            status.textContent =
                "Não foi possível gerar o relatório. Verifique a conexão com a internet e tente novamente.";
            botaoExcel.disabled = false;
            botaoPdf.disabled = false;
        }
    };

    botaoExcel.addEventListener("click", () => void gerar("xlsx"));
    botaoPdf.addEventListener("click", () => void gerar("pdf"));
    botaoCancelar.addEventListener("click", () => janelaExportar.close());

    acoes.append(botaoExcel, botaoPdf, botaoCancelar);
    janelaExportar.append(titulo, descricao, status, acoes);
    janelaExportar.showModal();
}

btnExportar?.addEventListener("click", abrirJanelaExportacao);


// ---------- 17) Inicialização da página ----------

// Atualiza o contador ao carregar a página.
atualizarContadorFiltros();

// Carrega o histórico do back-end.
quantidadeRegistros && (quantidadeRegistros.textContent = "Carregando histórico... (o servidor pode levar alguns segundos para acordar)");
void carregarHistorico();

// Ao voltar para esta aba, busca o que foi dispensado enquanto ela estava em segundo plano.
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void carregarHistorico();
});