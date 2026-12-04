// ============================================================
// historico.ts - Página "Histórico de Dispensações" (FarmaHosp)
// Responsável por: pesquisar registros, aplicar filtros avançados,
// ordenar dispensações por data e valor e atualizar o contador
// de filtros ativos.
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
        const dataA = a.dataset.data ?? "";
        const dataB = b.dataset.data ?? "";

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
        const texto = registro.textContent
            ?.toLocaleLowerCase("pt-BR") ?? "";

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

    // Atualiza a ordem dos registros e o contador de filtros.
    ordenarRegistros();
    atualizarContadorFiltros();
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


// ---------- 13) Inicialização da página ----------

// Atualiza o contador ao carregar a página.
atualizarContadorFiltros();

// Aplica a ordenação inicial dos registros.
ordenarRegistros();