// ============================================================
// medicos.ts - Médicos (FICTÍCIOS) e CRM das prescrições (FarmaHosp)
// Usado pelas páginas Início, Dispensação e Histórico.
//
// Por que este arquivo existe:
//   O back-end ainda NÃO envia o médico responsável pela prescrição. Para a prescrição
//   mostrar "Médico" e "CRM" em todas as telas, o front escolhe um médico fictício da lista abaixo.
//   A escolha é FIXA: a mesma prescrição (mesmo id) sempre recebe o MESMO médico, então o que
//   aparece no Início é igual ao da Dispensação e ao que fica registrado no Histórico.
//
// Quando o back-end passar a enviar os dados reais (medico_nome e medico_crm),
// eles têm prioridade automática: não precisa mudar mais nada no front.
// ============================================================

// Um médico: nome e número do CRM (com a sigla do estado)
export interface Medico {
  nome: string;
  crm: string;
}

// Médicos fictícios (nomes e números inventados, só para o sistema)
const MEDICOS_FICTICIOS: Medico[] = [
  { nome: "Dr. Rafael Almeida Nogueira", crm: "CRM/SP 184532" },
  { nome: "Dra. Beatriz Carvalho Lima", crm: "CRM/SP 203817" },
  { nome: "Dr. Henrique Duarte Moreira", crm: "CRM/SP 176094" },
  { nome: "Dra. Camila Fernandes Rocha", crm: "CRM/SP 221450" },
  { nome: "Dr. Gustavo Pereira Santos", crm: "CRM/SP 159286" },
  { nome: "Dra. Larissa Monteiro Alves", crm: "CRM/SP 238761" },
  { nome: "Dr. Thiago Ribeiro Barbosa", crm: "CRM/SP 194073" },
  { nome: "Dra. Fernanda Azevedo Costa", crm: "CRM/SP 212905" },
];

// Médico usado se, por algum motivo, a escolha não achar ninguém na lista
const MEDICO_PADRAO: Medico = { nome: "Dr. Rafael Almeida Nogueira", crm: "CRM/SP 184532" };

// Devolve o texto limpo ou "" quando o valor não é um texto utilizável
function lerTexto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

// Escolhe o médico de uma prescrição:
//   1) se o back-end mandou nome E CRM, usa os dados reais;
//   2) senão, escolhe um médico fictício pelo id da prescrição (sempre o mesmo para o mesmo id).
export function escolherMedico(prescricaoId: number, nomeDoBackend?: unknown, crmDoBackend?: unknown): Medico {
  const nome = lerTexto(nomeDoBackend);
  const crm = lerTexto(crmDoBackend);
  if (nome && crm) return { nome, crm };

  // Resto da divisão do id pelo tamanho da lista: id 1 -> 1º médico, id 2 -> 2º médico, ... e volta ao início
  const id = Number.isFinite(prescricaoId) ? Math.abs(Math.trunc(prescricaoId)) : 0;
  return MEDICOS_FICTICIOS[id % MEDICOS_FICTICIOS.length] ?? MEDICO_PADRAO;
}

// Texto pronto para mostrar em uma linha: "Dr. Rafael Almeida Nogueira (CRM/SP 184532)"
export function textoDoMedico(medico: Medico): string {
  return `${medico.nome} (${medico.crm})`;
}