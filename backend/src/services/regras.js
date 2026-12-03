// Regras de negócio puras (sem banco) - facilmente testáveis.
export const TIPOS = ['SP', 'SG', 'SE'];

export const ESTADOS = [
  'EMITIDA', 'AGUARDANDO', 'CHAMADA', 'CHAMADA_NOVAMENTE',
  'EM_ATENDIMENTO', 'ATENDIDA', 'NAO_COMPARECEU', 'DESCARTADA',
];

// Máquina de estados: estado atual -> estados permitidos
export const TRANSICOES = {
  EMITIDA: ['AGUARDANDO', 'DESCARTADA'],
  AGUARDANDO: ['CHAMADA', 'DESCARTADA'],
  CHAMADA: ['CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO'],
  CHAMADA_NOVAMENTE: ['EM_ATENDIMENTO', 'NAO_COMPARECEU'],
  EM_ATENDIMENTO: ['ATENDIDA'],
  ATENDIDA: [],
  NAO_COMPARECEU: [],
  DESCARTADA: [],
};

export function podeTransitar(de, para) {
  return (TRANSICOES[de] ?? []).includes(para);
}

const pad = (n, t = 2) => String(n).padStart(t, '0');

/** YYMMDD-PPSQ  ex.: 261202-SP001 */
export function montarCodigo(data, tipo, sequencia) {
  const yy = pad(data.getFullYear() % 100);
  return `${yy}${pad(data.getMonth() + 1)}${pad(data.getDate())}-${tipo}${pad(sequencia, 3)}`;
}

/** 'YYYY-MM-DD HH:MM:SS' no horário local (evita conversão de fuso pelo driver). */
export function paraDatetime(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function paraData(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dentroDoExpediente(d, horaInicio = 7, horaFim = 17) {
  const h = d.getHours() + d.getMinutes() / 60;
  return h >= horaInicio && h < horaFim;
}

/**
 * Ordem de preferência para a próxima chamada: [SP] -> [SE|SG] -> [SP] -> [SE|SG]
 *  - se o último chamado foi SP, a vez é do grupo SE|SG (SE antes de SG), com SP como reserva;
 *  - caso contrário, a vez é de SP; se não houver, SE e depois SG.
 */
export function ordemDePreferencia(ultimoGrupo) {
  return ultimoGrupo === 'SP' ? ['SE', 'SG', 'SP'] : ['SP', 'SE', 'SG'];
}

/** disponiveis: tipos com ao menos uma senha AGUARDANDO. Retorna o tipo a chamar ou null. */
export function escolherProximoTipo(disponiveis, ultimoGrupo) {
  const set = new Set(disponiveis);
  return ordemDePreferencia(ultimoGrupo).find((t) => set.has(t)) ?? null;
}

export const grupoDoTipo = (tipo) => (tipo === 'SP' ? 'SP' : 'OUTRAS');

export const NOMES_TIPO = {
  SP: 'Prioritária',
  SG: 'Geral',
  SE: 'Retirada de exames',
};

/** Texto lido em voz alta nas chamadas. */
export function textoDeAudio({ tipo, sequencia, guiche, ultimaChamada }) {
  const base = `Senha ${NOMES_TIPO[tipo]}, número ${sequencia}, guichê ${guiche}.`;
  return ultimaChamada ? `Última chamada. ${base}` : base;
}
