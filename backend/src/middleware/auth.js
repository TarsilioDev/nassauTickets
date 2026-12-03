import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ErroHttp } from '../erros.js';

export function autenticar(req, _res, next) {
  const cab = req.headers.authorization ?? '';
  const token = cab.startsWith('Bearer ') ? cab.slice(7) : null;
  if (!token) return next(new ErroHttp(401, 'Autenticação necessária.'));
  try {
    const p = jwt.verify(token, config.jwtSecret);
    req.usuario = { id: Number(p.sub), nome: p.nome, perfil: p.perfil };
    return next();
  } catch {
    return next(new ErroHttp(401, 'Sessão inválida ou expirada. Entre novamente.'));
  }
}

export function exigirGestor(req, _res, next) {
  if (req.usuario?.perfil !== 'GESTOR') return next(new ErroHttp(403, 'Acesso restrito ao gestor.'));
  return next();
}

// Limitador simples de tentativas de login (em memória): 5 falhas / 15 min por IP+usuário
const tentativas = new Map();
const JANELA_MS = 15 * 60 * 1000;
export const limiteLogin = {
  chave: (req) => `${req.ip}|${String(req.body?.usuario ?? '').toLowerCase()}`,
  bloqueado(req) {
    const t = tentativas.get(this.chave(req));
    return !!t && t.n >= 5 && Date.now() - t.desde < JANELA_MS;
  },
  falha(req) {
    const k = this.chave(req);
    const t = tentativas.get(k);
    if (!t || Date.now() - t.desde >= JANELA_MS) tentativas.set(k, { n: 1, desde: Date.now() });
    else t.n += 1;
  },
  sucesso(req) { tentativas.delete(this.chave(req)); },
};
