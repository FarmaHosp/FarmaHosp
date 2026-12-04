// ============================================================
// prescricoes.ts - Módulo COMPARTILHADO das prescrições (FarmaHosp)
// Usado pelas páginas Início (inicio.ts) e Dispensação (dispensacao.ts).
// Enquanto o back-end não existe, as prescrições ficam guardadas no
// localStorage do navegador; assim as duas páginas enxergam os mesmos dados.
// ============================================================

// ---------- Tipos ----------

// Setores do hospital
export type Setor = "UTI" | "Enfermaria";

// Uma prescrição médica que chega para a farmácia atender
export interface Prescricao {
  id: number;
  setor: Setor;
  leito: number; // 1 a 5 (mesmo padrão da Dispensação)
  paciente: string; // paciente internado naquele leito no momento
  medicamentos: string[]; // nomes dos medicamentos prescritos (iguais aos do catálogo)
  recebidaEm: Date;
}

// Como a prescrição é gravada no localStorage (Date vira texto)
interface PrescricaoSalva extends Omit<Prescricao, "recebidaEm"> {
  recebidaEm: string;
}

// ---------- Configurações ----------

// true  = usa os dados de exemplo (guardados no localStorage) para testar
// false = busca as prescrições na API_PRESCRICOES (quando o back-end estiver pronto)
export const USAR_MOCK_PRESCRICOES: boolean = true;

// FUTURO: rota que o back-end vai criar para as prescrições médicas (ainda não existe)
const API_PRESCRICOES: string = "https://farmahosp-bh74.onrender.com/prescricoes";

// Nome da "gaveta" do localStorage (exportada para as páginas ouvirem mudanças vindas de outra aba)
export const CHAVE_PRESCRICOES: string = "farmahosp:prescricoes";

export const LEITOS_POR_SETOR: number = 5;
export const SETORES: Setor[] = ["UTI", "Enfermaria"];

// ---------- Dados de exemplo ----------
// ATENÇÃO: os nomes dos medicamentos precisam ser IGUAIS aos do catálogo (já sem "ampola", "frasco"...),
// porque é por eles que a Dispensação encontra o lote disponível de cada medicamento prescrito.

// Pacientes fictícios usados na simulação
const PACIENTES_EXEMPLO: string[] = [
  "Maria das Graças Oliveira",
  "João Carlos Pereira",
  "Antônia Ferreira Lima",
  "Roberto Alves Nogueira",
  "Luciana Martins Costa",
  "Francisco de Assis Ribeiro",
  "Helena Duarte Barros",
  "Paulo Sérgio Teixeira",
  "Beatriz Nascimento Rocha",
  "Marcos Vinícius Andrade",
];

// Conjuntos de medicamentos fictícios usados na simulação
const KITS_EXEMPLO: string[][] = [
  ["Adrenalina 1mg/mL", "Atropina Sulfato 0,25mg/mL"],
  ["Amiodarona 50mg/mL"],
  ["Ceftriaxona Sódica 1g", "Dipirona Sódica 500mg/mL"],
  ["Amoxicilina 500mg", "Buscopan Composto"],
  ["Amiodarona 50mg/mL", "Adrenalina 1mg/mL", "Atropina Sulfato 0,25mg/mL"],
  ["Buscopan Composto", "Dipirona Sódica 500mg/mL"],
];

// ---------- Funções de apoio ----------

// Remove acentos e maiúsculas
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Cria uma data "X minutos atrás"
function minutosAtras(minutos: number): Date {
  return new Date(Date.now() - minutos * 60000);
}

// Escolhe um item aleatório de uma lista
function sortear<T>(itens: T[]): T {
  return itens[Math.floor(Math.random() * itens.length)];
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

// ---------- Armazenamento (localStorage) ----------

// Lê as prescrições guardadas. Devolve null se ainda não existe nada guardado.
function lerSalvas(): Prescricao[] | null {
  try {
    const texto = localStorage.getItem(CHAVE_PRESCRICOES);
    if (texto === null) return null;
    const prescricoesSalvas = JSON.parse(texto) as PrescricaoSalva[];
    return prescricoesSalvas.map((p) => ({ ...p, recebidaEm: new Date(p.recebidaEm) }));
  } catch {
    return null;
  }
}

// Guarda a lista inteira
function gravarSalvas(prescricoes: Prescricao[]): void {
  try {
    const salvas: PrescricaoSalva[] = prescricoes.map((p) => ({
      ...p,
      recebidaEm: p.recebidaEm.toISOString(),
    }));
    localStorage.setItem(CHAVE_PRESCRICOES, JSON.stringify(salvas));
  } catch (erro) {
    console.error("Não foi possível guardar as prescrições.", erro);
  }
}

// Prescrições iniciais de exemplo (criadas só na primeira vez que o sistema abre)
function prescricoesIniciais(): Prescricao[] {
  return [
    {
      id: 1,
      setor: "UTI",
      leito: 2,
      paciente: "Maria das Graças Oliveira",
      medicamentos: ["Adrenalina 1mg/mL", "Amiodarona 50mg/mL", "Atropina Sulfato 0,25mg/mL"],
      recebidaEm: minutosAtras(35),
    },
    {
      id: 2,
      setor: "Enfermaria",
      leito: 4,
      paciente: "João Carlos Pereira",
      medicamentos: ["Ceftriaxona Sódica 1g", "Buscopan Composto"],
      recebidaEm: minutosAtras(18),
    },
    {
      id: 3,
      setor: "UTI",
      leito: 5,
      paciente: "Roberto Alves Nogueira",
      medicamentos: ["Amiodarona 50mg/mL"],
      recebidaEm: minutosAtras(4),
    },
  ];
}

// Lista do modo exemplo: se nunca foi criada, cria e guarda
function carregarMock(): Prescricao[] {
  let prescricoes = lerSalvas();
  if (prescricoes === null) {
    prescricoes = prescricoesIniciais();
    gravarSalvas(prescricoes);
  }
  return prescricoes;
}

// ---------- API (usada quando USAR_MOCK_PRESCRICOES = false) ----------

// Aceita o item da API nos formatos mais prováveis. AJUSTE aqui quando o back-end definir o JSON.
// Formato esperado (sugestão):
//   { id, setor: "UTI" | "Enfermaria", leito: 3, paciente: "Nome",
//     medicamentos: ["Dipirona Sódica 500mg/mL", ...] (ou [{ nome: "..." }]), criado_em: "2026-12-04T10:00:00Z" }
function normalizarPrescricao(bruto: unknown): Prescricao {
  const p = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const itensMedicamentos = Array.isArray(p.medicamentos) ? p.medicamentos : [];
  const medicamentos = itensMedicamentos.map((m: unknown) =>
    typeof m === "string" ? m : String((m as { nome?: unknown } | null)?.nome ?? "Medicamento"),
  );
  const data = new Date(String(p.criado_em ?? p.recebida_em ?? ""));
  return {
    id: Number(p.id ?? 0),
    setor: normalizar(String(p.setor ?? "")) === "uti" ? "UTI" : "Enfermaria",
    leito: Number(p.leito ?? 0),
    paciente: String(p.paciente ?? p.paciente_nome ?? "Paciente não informado"),
    medicamentos,
    recebidaEm: Number.isNaN(data.getTime()) ? new Date() : data,
  };
}

// ---------- Funções usadas pelas páginas ----------

// Devolve as prescrições pendentes: de exemplo (mock) ou da API (quando o back-end existir)
export async function buscarPrescricoes(): Promise<Prescricao[]> {
  if (USAR_MOCK_PRESCRICOES) return carregarMock();
  const resposta = await fetch(API_PRESCRICOES);
  if (!resposta.ok) throw new Error(`Falha ao listar prescrições (status ${resposta.status}).`);
  const dados: unknown = await resposta.json();
  return (Array.isArray(dados) ? dados : []).map(normalizarPrescricao);
}

// Tira a prescrição da fila (chamada depois que a dispensação foi registrada)
export async function removerPrescricao(id: number): Promise<void> {
  if (USAR_MOCK_PRESCRICOES) {
    gravarSalvas(carregarMock().filter((p) => p.id !== id));
    return;
  }
  // FUTURO: com o back-end pronto, ele mesmo deve marcar a prescrição como atendida
  // ao receber a dispensação, ou o front chama aqui a rota de atualização.
}

// Botão "Simular nova prescrição": cria uma prescrição de exemplo num leito livre.
// Devolve a nova prescrição, ou null se todos os leitos já têm prescrição pendente.
export function simularNovaPrescricao(): Prescricao | null {
  const prescricoesAtuais = carregarMock();

  // Um leito só tem um paciente por vez: procura os leitos sem prescrição pendente
  const leitosLivres: { setor: Setor; leito: number }[] = [];
  SETORES.forEach((setor) => {
    for (let leito = 1; leito <= LEITOS_POR_SETOR; leito++) {
      if (!prescricoesAtuais.some((p) => p.setor === setor && p.leito === leito)) {
        leitosLivres.push({ setor, leito });
      }
    }
  });
  if (leitosLivres.length === 0) return null;

  const destino = sortear(leitosLivres);
  // Evita repetir um paciente que já está em outro leito
  const pacientesEmUso = prescricoesAtuais.map((p) => p.paciente);
  const pacientesLivres = PACIENTES_EXEMPLO.filter((nome) => !pacientesEmUso.includes(nome));

  const novaPrescricao: Prescricao = {
    id: prescricoesAtuais.reduce((maior, p) => Math.max(maior, p.id), 0) + 1,
    setor: destino.setor,
    leito: destino.leito,
    paciente: sortear(pacientesLivres.length > 0 ? pacientesLivres : PACIENTES_EXEMPLO),
    medicamentos: sortear(KITS_EXEMPLO),
    recebidaEm: new Date(),
  };
  gravarSalvas([...prescricoesAtuais, novaPrescricao]);
  return novaPrescricao;
}