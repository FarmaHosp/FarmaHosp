// ============================================================
// prescricoes.ts - Módulo COMPARTILHADO das prescrições (FarmaHosp)
// Usado pelas páginas Início (inicio.ts) e Dispensação (dispensacao.ts).
// TODAS as informações vêm do BACK-END (GET /prescricoes e GET /dispensacoes).
// O front só lê e mostra: quem cria as prescrições, escolhe os lotes e atualiza o status é o back-end.
// ============================================================

// ---------- Tipos ----------

// Grupo do setor, usado só para as cores (UTI ou Enfermaria)
export type Setor = "UTI" | "Enfermaria";

// Um item da prescrição, como o back-end envia (tabela itens_prescricao)
export interface ItemPrescricao {
  id: number;
  medicamentoId?: number; // id do medicamento (lote) gravado na prescrição
  nomeBruto: string; // nome EXATAMENTE como está no back-end (é por ele que o back-end acha os lotes)
  nome: string; // nome para exibir (sem "ampola, frasco..."; mesmo padrão do catálogo)
  quantidade: number; // quantidade prescrita
  dispensada: number; // quanto já foi dispensado em dispensações anteriores
  restante: number; // quanto ainda falta dispensar (prescrita - dispensada)
}

// Uma prescrição médica que chega para a farmácia atender
export interface Prescricao {
  id: number; // id da prescrição no banco (é o prescricao_id usado ao dispensar)
  status: string; // PENDENTE ou PARCIALMENTE_DISPENSADA
  setor: Setor; // grupo do setor: define as cores
  setorNome: string; // nome legível do setor ("UTI Adulto", "Clínica Médica", "Enfermaria")
  leito: number; // número do leito (leito_id do back-end)
  paciente: string;
  medicamentos: string[]; // nomes (para exibir) dos itens que ainda faltam dispensar
  itens: ItemPrescricao[];
  recebidaEm: Date;
}

// ---------- Configurações ----------

const API_BASE: string = "https://farmahosp-bh74.onrender.com";
const API_PRESCRICOES: string = `${API_BASE}/prescricoes`;
const API_DISPENSACOES: string = `${API_BASE}/dispensacoes`;

// Status que o back-end aceita para novas dispensações (dispensacao.repository: PENDENTE e PARCIALMENTE_DISPENSADA)
const STATUS_NA_FILA: string[] = ["PENDENTE", "PARCIALMENTE_DISPENSADA"];

// Setores que o back-end envia (enum SetorEnfermaria do prescricao.type) e como aparecem na tela.
// OBS.: o back-end escreve "EMFERMARIA" (com M); "ENFERMARIA" também é aceito, caso corrijam lá.
const NOMES_SETOR: Record<string, string> = {
  UTI_ADULTO: "UTI Adulto",
  CLINICA_MEDICA: "Clínica Médica",
  EMFERMARIA: "Enfermaria",
  ENFERMARIA: "Enfermaria",
};

// ---------- Funções de apoio ----------

// Remove do nome a forma farmacêutica, o volume da embalagem e a via "IV"
// (mesma regra do catálogo e da Dispensação, só para EXIBIR o nome)
// "Dipirona Sódica 500mg/mL Ampola 2mL" -> "Dipirona Sódica 500mg/mL"
function limparNome(nome: string): string {
  return nome
    .replace(/\s+(?:frasco-ampola|frasco|ampola|bolsa|seringa|c[aá]psula|comprimido)(?:\s+\d+(?:,\d+)?\s?ml)?(?=\s|$)/gi, "")
    .replace(/\s+IV(?=\s|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Chave usada para comparar nomes do MESMO jeito que o back-end: LOWER(BTRIM(nome)).
// (Não tira acentos nem "ampola": se o nome da prescrição não for igual ao do lote, o back-end não acha o lote.)
export function chaveDoBackend(nome: string): string {
  return nome.trim().toLowerCase();
}

// "há 5 min", "há 2 h"...
export function tempoRelativo(data: Date): string {
  const minutos = Math.max(0, Math.round((Date.now() - data.getTime()) / 60000));
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  return `há ${Math.floor(horas / 24)} d`;
}

// PRIORIDADE: a prescrição mais antiga (que espera há mais tempo) vem primeiro
export function ordenarPorPrioridade(prescricoes: Prescricao[]): Prescricao[] {
  return prescricoes.slice().sort((a, b) => a.recebidaEm.getTime() - b.recebidaEm.getTime());
}

// Endereço da Dispensação já destacando a prescrição clicada
export function urlDaPrescricao(id: number): string {
  return `./dispensacao.html?prescricao=${id}`;
}

// ---------- Leitura do back-end ----------

// Converte o setor do back-end no grupo da tela (UTI / Enfermaria) e no nome para exibir
function interpretarSetor(bruto: unknown): { setor: Setor; nome: string } {
  const texto = String(bruto ?? "").trim().toUpperCase();
  const setor: Setor = texto.startsWith("UTI") ? "UTI" : "Enfermaria";
  const nome =
    NOMES_SETOR[texto] ??
    (texto
      ? texto
          .replace(/_/g, " ")
          .toLowerCase()
          .replace(/(^|\s)\S/g, (letra) => letra.toUpperCase())
      : "Setor não informado");
  return { setor, nome };
}

// Quanto de cada medicamento já foi dispensado em cada prescrição (vem do histórico de dispensações).
// Chave: "<id da prescrição>|<nome do medicamento no formato do back-end>"
async function buscarQuantidadesDispensadas(): Promise<Map<string, number>> {
  const resposta = await fetch(API_DISPENSACOES);
  if (!resposta.ok) throw new Error(`Falha ao listar dispensações (status ${resposta.status}).`);
  const dados: unknown = await resposta.json();
  const mapa = new Map<string, number>();
  if (!Array.isArray(dados)) return mapa;
  (dados as Record<string, unknown>[]).forEach((linha) => {
    const chave = `${Number(linha.prescricao_id)}|${chaveDoBackend(String(linha.medicamento_nome ?? ""))}`;
    mapa.set(chave, (mapa.get(chave) ?? 0) + (Number(linha.quantidade) || 0));
  });
  return mapa;
}

// Converte uma prescrição do back-end (prescricao.repository) para o modelo usado na tela.
// Formato que o back-end envia:
//   { id, id_externo, leito_id, paciente, setor, data_emissao, data_recebimento, status,
//     medicamentos: [{ id, medicamento_id, nome_medicamento, quantidade }] }
function normalizarPrescricao(bruto: unknown, dispensadas: Map<string, number>): Prescricao {
  const p = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const id = Number(p.id ?? 0);

  const itensBrutos = Array.isArray(p.medicamentos) ? p.medicamentos : [];
  const itens: ItemPrescricao[] = itensBrutos.map((m: unknown, indice: number) => {
    const item = (typeof m === "object" && m !== null ? m : {}) as Record<string, unknown>;
    const nomeBruto = String(item.nome_medicamento ?? item.nome ?? "").trim();
    const quantidade = Number(item.quantidade ?? 0) || 0;
    const dispensada = dispensadas.get(`${id}|${chaveDoBackend(nomeBruto)}`) ?? 0;
    return {
      id: Number(item.id ?? indice + 1),
      medicamentoId: Number(item.medicamento_id) > 0 ? Number(item.medicamento_id) : undefined,
      nomeBruto,
      nome: limparNome(nomeBruto) || "Medicamento",
      quantidade,
      dispensada,
      restante: Math.max(0, quantidade - dispensada),
    };
  });

  const data = new Date(String(p.data_recebimento ?? p.data_emissao ?? ""));
  const { setor, nome } = interpretarSetor(p.setor);

  return {
    id,
    status: String(p.status ?? ""),
    setor,
    setorNome: nome,
    leito: Number(p.leito_id ?? 0),
    paciente: String(p.paciente ?? "").trim() || "Não informado",
    medicamentos: itens.filter((i) => i.restante > 0).map((i) => i.nome),
    itens,
    recebidaEm: Number.isNaN(data.getTime()) ? new Date() : data,
  };
}

// ---------- Funções usadas pelas páginas ----------

// Devolve as prescrições a atender (PENDENTE e PARCIALMENTE_DISPENSADA), SEM limite de quantidade.
// Só aparecem as que ainda têm algo a dispensar.
export async function buscarPrescricoes(): Promise<Prescricao[]> {
  // Uma consulta por status (o back-end aceita um status por vez), todas ao mesmo tempo
  const listas = await Promise.all(
    STATUS_NA_FILA.map(async (status): Promise<unknown[]> => {
      const resposta = await fetch(`${API_PRESCRICOES}?status=${encodeURIComponent(status)}`);
      if (!resposta.ok) throw new Error(`Falha ao listar prescrições (status ${resposta.status}).`);
      const dados: unknown = await resposta.json();
      return Array.isArray(dados) ? dados : [];
    }),
  );
  const brutas = ([] as unknown[]).concat(...listas);

  // A lista de prescrições não informa o que já foi dispensado: para as parcialmente dispensadas,
  // o front soma as quantidades do histórico de dispensações
  const temParcial = brutas.some((b) => (b as Record<string, unknown>)?.status === "PARCIALMENTE_DISPENSADA");
  const dispensadas = temParcial ? await buscarQuantidadesDispensadas() : new Map<string, number>();

  const idsVistos = new Set<number>();
  return brutas
    .map((b) => normalizarPrescricao(b, dispensadas))
    .filter((p) => {
      if (idsVistos.has(p.id)) return false;
      idsVistos.add(p.id);
      return p.itens.some((i) => i.restante > 0);
    });
}