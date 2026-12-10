// ============================================================
// prescricoes.ts - Módulo COMPARTILHADO das prescrições (FarmaHosp)
// Usado pelas páginas Início (inicio.ts) e Dispensação (dispensacao.ts).
// TODAS as informações vêm do BACK-END (GET /prescricoes).
// O front só lê e mostra: quem cria as prescrições, escolhe os lotes e atualiza o status é o back-end.
// ============================================================

// ALTERAÇÃO (médico/CRM): módulo com a escolha do médico (dados do back-end ou fictícios)
import { escolherMedico } from "./medico.js";

// ---------- Tipos ----------

// Setores oficiais do sistema (iguais ao enum SetorEnfermaria do back-end)
export type Setor = "UTI_ADULTO" | "ENFERMARIA" | "CLINICA_MEDICA";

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
  idExterno?: number; // id da prescrição no sistema de origem
  status: string; // PENDENTE ou PARCIALMENTE_DISPENSADA
  setor: Setor; // código do setor, igual ao do back-end
  setorNome: string; // nome legível do setor ("UTI Adulto", "Clínica Médica", "Enfermaria")
  setorClasse: string; // sufixo da classe CSS do setor ("uti", "enfermaria", "clinica")
  leito: number; // número do leito (leito_id do back-end)
  paciente: string;
  medico: string; // ALTERAÇÃO (médico/CRM): nome do médico que fez a prescrição
  crm: string; // ALTERAÇÃO (médico/CRM): CRM do médico (ex.: "CRM/SP 184532")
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

// Os 3 setores do back-end (enum SetorEnfermaria), o nome na tela e a classe de cor do card
const INFO_SETOR: Record<Setor, { nome: string; classe: string }> = {
  UTI_ADULTO: { nome: "UTI Adulto", classe: "uti" },
  ENFERMARIA: { nome: "Enfermaria", classe: "enfermaria" },
  CLINICA_MEDICA: { nome: "Clínica Médica", classe: "clinica" },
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

// Classe CSS do card de um setor: "prescricao--uti", "prescricao--enfermaria" ou "prescricao--clinica"
export function classeDoSetor(setor: Setor): string {
  return INFO_SETOR[setor].classe;
}

// ---------- Leitura do back-end ----------

// O back-end só aceita (e só grava) um dos 3 setores do enum, então aqui o valor é lido como veio.
// Só tira espaços, acentos e maiúsculas por segurança ("UTI Adulto" -> "UTI_ADULTO").
function interpretarSetor(bruto: unknown): Setor {
  const normalizado = String(bruto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .toUpperCase();

  if (normalizado in INFO_SETOR) return normalizado as Setor;

  // Não deveria acontecer (o back-end valida o setor ao receber a prescrição)
  console.warn(`Setor desconhecido enviado pelo back-end: "${String(bruto)}". Exibindo como Enfermaria.`);
  return "ENFERMARIA";
}

// FALLBACK: só é usado se o back-end ainda não enviar "quantidade_dispensada" em cada item.
// Calcula pelo histórico de dispensações (GET /dispensacoes) quanto de cada medicamento já saiu.
async function buscarQuantidadesDispensadas(): Promise<Map<string, number>> {
  const resposta = await fetch(API_DISPENSACOES);
  if (!resposta.ok) throw new Error(`Falha ao listar dispensações (status ${resposta.status}).`);
  const dados: unknown = await resposta.json();
  const mapa = new Map<string, number>();
  if (!Array.isArray(dados)) return mapa;

  (dados as Record<string, unknown>[]).forEach((dispensacao) => {
    const prescricaoId = Number(dispensacao.prescricao_id);
    const itens = Array.isArray(dispensacao.medicamentos) ? (dispensacao.medicamentos as Record<string, unknown>[]) : [];

    itens.forEach((item) => {
      const chave = `${prescricaoId}|${chaveDoBackend(String(item.medicamento_nome ?? ""))}`;
      mapa.set(chave, (mapa.get(chave) ?? 0) + (Number(item.quantidade) || 0));
    });
  });
  return mapa;
}

// Lê a lista de itens ("medicamentos") de uma prescrição bruta do back-end
function itensBrutosDe(bruto: unknown): Record<string, unknown>[] {
  const p = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  return Array.isArray(p.medicamentos) ? (p.medicamentos as Record<string, unknown>[]) : [];
}

// true se o back-end NÃO mandou "quantidade_dispensada" em algum item (aí precisa do fallback pelo histórico)
function faltaQuantidadeDispensada(bruto: unknown): boolean {
  return itensBrutosDe(bruto).some((item) => item?.quantidade_dispensada === undefined);
}

// Converte uma prescrição do back-end (prescricao.repository) para o modelo usado na tela.
function normalizarPrescricao(bruto: unknown, historico: Map<string, number>): Prescricao {
  const p = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const id = Number(p.id ?? 0);

  const itens: ItemPrescricao[] = itensBrutosDe(bruto).map((item, indice) => {
    const nomeBruto = String(item.nome_medicamento ?? item.nome ?? "").trim();
    const quantidade = Number(item.quantidade ?? 0) || 0;

    // Preferência: o valor calculado pelo próprio back-end (por item da prescrição)
    const dispensada =
      item.quantidade_dispensada !== undefined
        ? Number(item.quantidade_dispensada) || 0
        : (historico.get(`${id}|${chaveDoBackend(nomeBruto)}`) ?? 0);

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
  const setor = interpretarSetor(p.setor);
  const idExterno = Number(p.id_externo);

  // ALTERAÇÃO (médico/CRM): usa o médico enviado pelo back-end (medico_nome / medico_crm).
  // Se o back-end ainda não enviar, usa um médico fictício fixo para o id desta prescrição.
  const medico = escolherMedico(id, p.medico_nome ?? p.medico, p.medico_crm ?? p.crm);

  return {
    id,
    idExterno: Number.isInteger(idExterno) && idExterno > 0 ? idExterno : undefined,
    status: String(p.status ?? ""),
    setor,
    setorNome: INFO_SETOR[setor].nome,
    setorClasse: INFO_SETOR[setor].classe,
    leito: Number(p.leito_id ?? 0),
    paciente: String(p.paciente ?? "").trim() || "Não informado",
    medico: medico.nome, // ALTERAÇÃO (médico/CRM)
    crm: medico.crm, // ALTERAÇÃO (médico/CRM)
    medicamentos: itens.filter((i) => i.restante > 0).map((i) => i.nome),
    itens,
    recebidaEm: Number.isNaN(data.getTime()) ? new Date() : data,
  };
}

// ---------- Funções usadas pelas páginas ----------

export async function buscarPrescricoes(): Promise<Prescricao[]> {
  const listas = await Promise.all(
    STATUS_NA_FILA.map(async (status): Promise<unknown[]> => {
      const resposta = await fetch(`${API_PRESCRICOES}?status=${encodeURIComponent(status)}`);
      if (!resposta.ok) throw new Error(`Falha ao listar prescrições (status ${resposta.status}).`);
      const dados: unknown = await resposta.json();
      return Array.isArray(dados) ? dados : [];
    }),
  );
  const brutas = ([] as unknown[]).concat(...listas);

  // O histórico de dispensações só é buscado se o back-end não informou o que já foi dispensado
  const precisaHistorico = brutas.some(faltaQuantidadeDispensada);
  const historico = precisaHistorico ? await buscarQuantidadesDispensadas() : new Map<string, number>();

  const idsVistos = new Set<number>();
  return brutas
    .map((b) => normalizarPrescricao(b, historico))
    .filter((p) => {
      if (idsVistos.has(p.id)) return false;
      idsVistos.add(p.id);
      return p.itens.some((i) => i.restante > 0);
    });
}