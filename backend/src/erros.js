export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

const CODIGOS_BANCO_INDISPONIVEL = new Set([
  'ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ETIMEDOUT', 'ENOTFOUND',
  'ER_CON_COUNT_ERROR', 'ECONNRESET', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR',
]);

export const bancoIndisponivel = (e) =>
  CODIGOS_BANCO_INDISPONIVEL.has(e?.code) || e?.fatal === true;

export const assincrono = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// eslint-disable-next-line no-unused-vars
export function tratadorDeErros(err, req, res, next) {
  if (err instanceof ErroHttp) return res.status(err.status).json({ erro: err.message });
  if (bancoIndisponivel(err)) {
    return res.status(503).json({ erro: 'Serviço temporariamente indisponível. Tente novamente em instantes.', codigo: 'BANCO_INDISPONIVEL' });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  console.error('[erro]', err);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
}
