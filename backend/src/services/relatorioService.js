import { pool } from '../db.js';
import { paraData } from './regras.js';
import { ErroHttp } from '../erros.js';
import { TIPOS } from './regras.js';

/** Converte {tipo:'diario', data} ou {tipo:'mensal', mes:'YYYY-MM'} em [inicio, fim] (datas). */
export function intervalo({ tipo, data, mes }) {
  if (tipo === 'diario') {
    const d = data ?? paraData();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new ErroHttp(400, 'Data inválida. Use AAAA-MM-DD.');
    return { inicio: d, fim: d, titulo: `Relatório diário — ${d.split('-').reverse().join('/')}` };
  }
  if (tipo === 'mensal') {
    const m = mes ?? paraData().slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new ErroHttp(400, 'Mês inválido. Use AAAA-MM.');
    const [a, mm] = m.split('-').map(Number);
    const ultimo = new Date(a, mm, 0).getDate();
    return { inicio: `${m}-01`, fim: `${m}-${String(ultimo).padStart(2, '0')}`, titulo: `Relatório mensal — ${m.split('-').reverse().join('/')}` };
  }
  throw new ErroHttp(400, "Tipo de relatório inválido. Use 'diario' ou 'mensal'.");
}

export async function gerarRelatorio(params) {
  const { inicio, fim, titulo } = intervalo(params);
  const faixa = [inicio, fim];

  const [porTipoRows] = await pool.execute(
    `SELECT tipo, COUNT(*) AS emitidas,
            SUM(estado='ATENDIDA') AS atendidas,
            SUM(estado='NAO_COMPARECEU') AS nao_compareceu,
            SUM(estado='DESCARTADA') AS descartadas,
            AVG(CASE WHEN estado='ATENDIDA' THEN TIMESTAMPDIFF(SECOND, inicio_atendimento_em, fim_atendimento_em) END) AS tm_seg
       FROM senhas WHERE DATE(emitida_em) BETWEEN ? AND ? GROUP BY tipo`, faixa,
  );
  const porTipo = Object.fromEntries(TIPOS.map((t) => [t, { emitidas: 0, atendidas: 0, naoCompareceu: 0, descartadas: 0, tempoMedioSegundos: null }]));
  porTipoRows.forEach((r) => {
    porTipo[r.tipo] = {
      emitidas: Number(r.emitidas), atendidas: Number(r.atendidas),
      naoCompareceu: Number(r.nao_compareceu), descartadas: Number(r.descartadas),
      tempoMedioSegundos: r.tm_seg === null ? null : Math.round(Number(r.tm_seg)),
    };
  });
  const emitidas = TIPOS.reduce((s, t) => s + porTipo[t].emitidas, 0);
  const atendidas = TIPOS.reduce((s, t) => s + porTipo[t].atendidas, 0);
  const naoCompareceu = TIPOS.reduce((s, t) => s + porTipo[t].naoCompareceu, 0);

  const [[tm]] = await pool.execute(
    `SELECT AVG(TIMESTAMPDIFF(SECOND, inicio_atendimento_em, fim_atendimento_em)) AS tm
       FROM senhas WHERE estado='ATENDIDA' AND DATE(emitida_em) BETWEEN ? AND ?`, faixa,
  );

  // Detalhado: campos de atendimento ficam em branco para senhas não atendidas
  const [det] = await pool.execute(
    `SELECT codigo, tipo, estado, emitida_em,
            CASE WHEN estado='ATENDIDA' THEN inicio_atendimento_em END AS atendimento_em,
            CASE WHEN estado='ATENDIDA' THEN guiche END AS guiche
       FROM senhas WHERE DATE(emitida_em) BETWEEN ? AND ? ORDER BY id`, faixa,
  );

  const [aud] = await pool.execute(
    `SELECT u.nome AS atendente, s.guiche, s.codigo, s.primeira_chamada_em, s.segunda_chamada_em,
            s.inicio_atendimento_em, s.fim_atendimento_em
       FROM senhas s LEFT JOIN usuarios u ON u.id = s.atendente_id
      WHERE s.primeira_chamada_em IS NOT NULL AND DATE(s.emitida_em) BETWEEN ? AND ?
      ORDER BY s.primeira_chamada_em`, faixa,
  );

  return {
    titulo, inicio, fim, geradoEm: new Date().toISOString(),
    resumo: {
      emitidas, atendidas, naoCompareceu,
      taxaNaoComparecimento: emitidas ? +(naoCompareceu / emitidas * 100).toFixed(1) : 0,
      tempoMedioSegundos: tm.tm === null ? null : Math.round(Number(tm.tm)),
    },
    porTipo,
    detalhado: det.map((r) => ({
      codigo: r.codigo, tipo: r.tipo, estado: r.estado, emitidaEm: r.emitida_em,
      atendimentoEm: r.atendimento_em ?? '', guiche: r.guiche ?? '',
    })),
    auditoria: aud.map((r) => ({
      atendente: r.atendente ?? '', guiche: r.guiche, senha: r.codigo,
      primeiraChamada: r.primeira_chamada_em, segundaChamada: r.segunda_chamada_em ?? '',
      inicioAtendimento: r.inicio_atendimento_em ?? '', fimAtendimento: r.fim_atendimento_em ?? '',
    })),
  };
}

/**
 * Proposta de acompanhamento de desempenho (dia corrente):
 *  - tempo médio de espera (emissão -> 1ª chamada) e de atendimento, por tipo
 *  - vazão por hora, fila atual e taxa de não comparecimento
 *  - aderência às metas de TM da especificação (SG 5 min, SP 15 min, SE ≤ 2 min)
 */
export async function desempenhoDoDia() {
  const dia = paraData();
  const [tipos] = await pool.execute(
    `SELECT tipo,
            AVG(TIMESTAMPDIFF(SECOND, emitida_em, primeira_chamada_em)) AS espera_seg,
            AVG(CASE WHEN estado='ATENDIDA' THEN TIMESTAMPDIFF(SECOND, inicio_atendimento_em, fim_atendimento_em) END) AS tm_seg,
            SUM(estado='ATENDIDA') AS atendidas, COUNT(*) AS emitidas
       FROM senhas WHERE DATE(emitida_em)=? GROUP BY tipo`, [dia],
  );
  const [horas] = await pool.execute(
    `SELECT HOUR(fim_atendimento_em) AS hora, COUNT(*) AS n FROM senhas
      WHERE estado='ATENDIDA' AND DATE(emitida_em)=? GROUP BY hora ORDER BY hora`, [dia],
  );
  const metas = { SP: 15 * 60, SG: 5 * 60, SE: 2 * 60 };
  return {
    dia,
    porTipo: tipos.map((r) => ({
      tipo: r.tipo, emitidas: Number(r.emitidas), atendidas: Number(r.atendidas),
      esperaMediaSegundos: r.espera_seg === null ? null : Math.round(Number(r.espera_seg)),
      tempoMedioSegundos: r.tm_seg === null ? null : Math.round(Number(r.tm_seg)),
      metaSegundos: metas[r.tipo],
    })),
    atendimentosPorHora: horas.map((h) => ({ hora: h.hora, atendimentos: Number(h.n) })),
  };
}
