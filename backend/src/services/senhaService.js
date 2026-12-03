import { comTransacao, pool } from '../db.js';
import { config } from '../config.js';
import { ErroHttp } from '../erros.js';
import {
  TIPOS, montarCodigo, paraDatetime, paraData, dentroDoExpediente,
  escolherProximoTipo, grupoDoTipo, podeTransitar, textoDeAudio,
} from './regras.js';

function exigirExpediente(agora) {
  if (config.expedienteAtivo && !dentroDoExpediente(agora, config.horaInicio, config.horaFim)) {
    throw new ErroHttp(403, `Fora do expediente (${config.horaInicio}h às ${config.horaFim}h).`);
  }
}

async function registrarEvento(conn, senhaId, estado, { atendenteId = null, guiche = null, quando }) {
  await conn.execute(
    'INSERT INTO eventos_senha (senha_id, estado, atendente_id, guiche, ocorrido_em) VALUES (?,?,?,?,?)',
    [senhaId, estado, atendenteId, guiche, quando],
  );
}

const formatar = (s) => s && ({
  id: s.id, codigo: s.codigo, tipo: s.tipo, sequencia: s.sequencia, estado: s.estado,
  guiche: s.guiche, emitidaEm: s.emitida_em,
  primeiraChamadaEm: s.primeira_chamada_em, segundaChamadaEm: s.segunda_chamada_em,
  inicioAtendimentoEm: s.inicio_atendimento_em, fimAtendimentoEm: s.fim_atendimento_em,
});

/** AC emite senha no totem. A sequência diária é atômica (UPSERT + lock da linha). */
export async function emitir(tipo) {
  if (!TIPOS.includes(tipo)) throw new ErroHttp(400, 'Tipo de senha inválido. Use SP, SG ou SE.');
  const agora = new Date();
  exigirExpediente(agora);
  const dia = paraData(agora);
  const quando = paraDatetime(agora);

  return comTransacao(async (conn) => {
    await conn.execute(
      `INSERT INTO contadores_diarios (data, tipo, ultima_seq) VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE ultima_seq = ultima_seq + 1`,
      [dia, tipo],
    );
    const [[{ ultima_seq: seq }]] = await conn.execute(
      'SELECT ultima_seq FROM contadores_diarios WHERE data = ? AND tipo = ?', [dia, tipo],
    );
    const codigo = montarCodigo(agora, tipo, seq);
    const [r] = await conn.execute(
      `INSERT INTO senhas (codigo, tipo, sequencia, estado, emitida_em) VALUES (?,?,?,'AGUARDANDO',?)`,
      [codigo, tipo, seq, quando],
    );
    await registrarEvento(conn, r.insertId, 'EMITIDA', { quando });
    await registrarEvento(conn, r.insertId, 'AGUARDANDO', { quando });
    return { id: r.insertId, codigo, tipo, sequencia: seq, estado: 'AGUARDANDO', emitidaEm: quando };
  });
}

export async function senhaAtivaDoAtendente(atendenteId, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT * FROM senhas WHERE atendente_id = ? AND estado IN ('CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO')
     ORDER BY id DESC LIMIT 1`, [atendenteId],
  );
  return rows[0] ? formatar(rows[0]) : null;
}

/**
 * AA chama a próxima senha. Concorrência: a linha única de estado_fila é bloqueada (FOR UPDATE),
 * serializando chamadas simultâneas; a senha é escolhida com FOR UPDATE, então duas chamadas
 * nunca recebem a mesma senha e cada guichê/atendente fica com uma senha distinta.
 */
export async function chamarProxima(usuario, guiche) {
  const g = Number(guiche);
  if (!Number.isInteger(g) || g < 1 || g > config.numGuiches) {
    throw new ErroHttp(400, `Informe um guichê entre 1 e ${config.numGuiches}.`);
  }
  const agora = new Date();
  exigirExpediente(agora);
  const dia = paraData(agora);
  const quando = paraDatetime(agora);

  return comTransacao(async (conn) => {
    const [[estadoFila]] = await conn.execute('SELECT ultimo_grupo FROM estado_fila WHERE id = 1 FOR UPDATE');

    const [ativas] = await conn.execute(
      `SELECT id, atendente_id, guiche FROM senhas
       WHERE estado IN ('CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO') AND (atendente_id = ? OR guiche = ?)`,
      [usuario.id, g],
    );
    if (ativas.some((a) => a.atendente_id === usuario.id)) {
      throw new ErroHttp(409, 'Você já tem uma senha em andamento. Finalize-a antes de chamar a próxima.');
    }
    if (ativas.length) throw new ErroHttp(409, `O guichê ${g} está em uso por outro atendente.`);

    const [tipos] = await conn.execute(
      `SELECT DISTINCT tipo FROM senhas WHERE estado = 'AGUARDANDO' AND DATE(emitida_em) = ?`, [dia],
    );
    const tipo = escolherProximoTipo(tipos.map((t) => t.tipo), estadoFila.ultimo_grupo);
    if (!tipo) return { senha: null, mensagem: 'Não há senhas aguardando.' };

    const [[alvo]] = await conn.execute(
      `SELECT id FROM senhas WHERE estado = 'AGUARDANDO' AND tipo = ? AND DATE(emitida_em) = ?
       ORDER BY id LIMIT 1 FOR UPDATE`, [tipo, dia],
    );
    await conn.execute(
      `UPDATE senhas SET estado='CHAMADA', guiche=?, atendente_id=?, primeira_chamada_em=? WHERE id=?`,
      [g, usuario.id, quando, alvo.id],
    );
    await conn.execute('UPDATE estado_fila SET ultimo_grupo=?, atualizado_em=? WHERE id=1', [grupoDoTipo(tipo), quando]);
    await registrarEvento(conn, alvo.id, 'CHAMADA', { atendenteId: usuario.id, guiche: g, quando });

    const [[s]] = await conn.execute('SELECT * FROM senhas WHERE id = ?', [alvo.id]);
    return {
      senha: formatar(s),
      audio: textoDeAudio({ tipo: s.tipo, sequencia: s.sequencia, guiche: g, ultimaChamada: false }),
    };
  });
}

async function carregarDoAtendente(conn, id, usuario) {
  const [[s]] = await conn.execute('SELECT * FROM senhas WHERE id = ? FOR UPDATE', [id]);
  if (!s) throw new ErroHttp(404, 'Senha não encontrada.');
  if (s.atendente_id !== usuario.id) throw new ErroHttp(403, 'Esta senha está com outro atendente.');
  return s;
}

function exigirTransicao(s, para) {
  if (!podeTransitar(s.estado, para)) {
    throw new ErroHttp(409, `Transição inválida: ${s.estado} → ${para}.`);
  }
}

/** "Chamar novamente": 2ª e última chamada (áudio precedido por "Última chamada"). */
export async function chamarNovamente(id, usuario) {
  const quando = paraDatetime();
  return comTransacao(async (conn) => {
    const s = await carregarDoAtendente(conn, id, usuario);
    exigirTransicao(s, 'CHAMADA_NOVAMENTE');
    await conn.execute(`UPDATE senhas SET estado='CHAMADA_NOVAMENTE', segunda_chamada_em=? WHERE id=?`, [quando, id]);
    await registrarEvento(conn, id, 'CHAMADA_NOVAMENTE', { atendenteId: usuario.id, guiche: s.guiche, quando });
    const [[n]] = await conn.execute('SELECT * FROM senhas WHERE id = ?', [id]);
    return {
      senha: formatar(n),
      audio: textoDeAudio({ tipo: n.tipo, sequencia: n.sequencia, guiche: n.guiche, ultimaChamada: true }),
    };
  });
}

export async function iniciarAtendimento(id, usuario) {
  const quando = paraDatetime();
  return comTransacao(async (conn) => {
    const s = await carregarDoAtendente(conn, id, usuario);
    exigirTransicao(s, 'EM_ATENDIMENTO');
    await conn.execute(`UPDATE senhas SET estado='EM_ATENDIMENTO', inicio_atendimento_em=? WHERE id=?`, [quando, id]);
    await registrarEvento(conn, id, 'EM_ATENDIMENTO', { atendenteId: usuario.id, guiche: s.guiche, quando });
    const [[n]] = await conn.execute('SELECT * FROM senhas WHERE id = ?', [id]);
    return { senha: formatar(n) };
  });
}

export async function finalizarAtendimento(id, usuario) {
  const quando = paraDatetime();
  return comTransacao(async (conn) => {
    const s = await carregarDoAtendente(conn, id, usuario);
    exigirTransicao(s, 'ATENDIDA');
    await conn.execute(`UPDATE senhas SET estado='ATENDIDA', fim_atendimento_em=? WHERE id=?`, [quando, id]);
    await registrarEvento(conn, id, 'ATENDIDA', { atendenteId: usuario.id, guiche: s.guiche, quando });
    const [[n]] = await conn.execute('SELECT * FROM senhas WHERE id = ?', [id]);
    return { senha: formatar(n) };
  });
}

/** Após as duas chamadas sem comparecimento, a senha é considerada abandonada. */
export async function registrarNaoComparecimento(id, usuario) {
  const quando = paraDatetime();
  return comTransacao(async (conn) => {
    const s = await carregarDoAtendente(conn, id, usuario);
    exigirTransicao(s, 'NAO_COMPARECEU');
    await conn.execute(`UPDATE senhas SET estado='NAO_COMPARECEU' WHERE id=?`, [id]);
    await registrarEvento(conn, id, 'NAO_COMPARECEU', { atendenteId: usuario.id, guiche: s.guiche, quando });
    const [[n]] = await conn.execute('SELECT * FROM senhas WHERE id = ?', [id]);
    return { senha: formatar(n) };
  });
}

/** Painel: apenas as 5 últimas senhas chamadas (nunca a próxima). */
export async function painel() {
  const dia = paraData();
  const [rows] = await pool.execute(
    `SELECT codigo, tipo, sequencia, guiche, segunda_chamada_em,
            COALESCE(segunda_chamada_em, primeira_chamada_em) AS ultima_chamada_em
       FROM senhas
      WHERE primeira_chamada_em IS NOT NULL AND DATE(primeira_chamada_em) = ?
      ORDER BY ultima_chamada_em DESC, id DESC LIMIT 5`, [dia],
  );
  const chamadas = rows.map((r, i) => ({
    codigo: r.codigo, tipo: r.tipo, guiche: r.guiche,
    ultimaChamada: r.segunda_chamada_em !== null,
    chamadaEm: r.ultima_chamada_em,
    audio: i === 0
      ? textoDeAudio({ tipo: r.tipo, sequencia: r.sequencia, guiche: r.guiche, ultimaChamada: r.segunda_chamada_em !== null })
      : undefined,
  }));
  return { chamadas, atualizadoEm: paraDatetime() };
}

export async function resumoDaFila() {
  const [rows] = await pool.execute(
    `SELECT tipo, COUNT(*) AS n FROM senhas WHERE estado='AGUARDANDO' AND DATE(emitida_em)=? GROUP BY tipo`,
    [paraData()],
  );
  const r = { SP: 0, SG: 0, SE: 0 };
  rows.forEach((x) => { r[x.tipo] = Number(x.n); });
  return { aguardando: r, total: r.SP + r.SG + r.SE };
}

/** Fim do expediente: senhas que ficaram na fila são descartadas. */
export async function descartarPendentes(agora = new Date()) {
  const quando = paraDatetime(agora);
  const dia = paraData(agora);
  const fimPassou = config.expedienteAtivo && agora.getHours() + agora.getMinutes() / 60 >= config.horaFim;
  return comTransacao(async (conn) => {
    const [pend] = await conn.execute(
      `SELECT id FROM senhas WHERE estado='AGUARDANDO' AND (DATE(emitida_em) < ? ${fimPassou ? 'OR DATE(emitida_em) = ?' : ''}) FOR UPDATE`,
      fimPassou ? [dia, dia] : [dia],
    );
    for (const { id } of pend) {
      await conn.execute(`UPDATE senhas SET estado='DESCARTADA' WHERE id=?`, [id]);
      await registrarEvento(conn, id, 'DESCARTADA', { quando });
    }
    return pend.length;
  });
}

