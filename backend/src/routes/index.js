import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { config } from '../config.js';
import { ErroHttp, assincrono } from '../erros.js';
import { autenticar, exigirGestor, limiteLogin } from '../middleware/auth.js';
import * as senhas from '../services/senhaService.js';
import { gerarRelatorio, desempenhoDoDia } from '../services/relatorioService.js';

export const rotas = Router();

// ---------- Saúde (usada pelo frontend para detectar falhas) ----------
rotas.get('/saude', assincrono(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', horario: new Date().toISOString() });
}));

// ---------- Autenticação (apenas atendente/gestor; cliente é anônimo) ----------
rotas.post('/auth/login', assincrono(async (req, res) => {
  const { usuario, senha } = req.body ?? {};
  if (!usuario || !senha) throw new ErroHttp(400, 'Informe usuário e senha.');
  if (limiteLogin.bloqueado(req)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
  const [[u]] = await pool.execute('SELECT * FROM usuarios WHERE usuario = ? AND ativo = 1', [String(usuario).toLowerCase()]);
  if (!u || !(await bcrypt.compare(String(senha), u.senha_hash))) {
    limiteLogin.falha(req);
    throw new ErroHttp(401, 'Usuário ou senha incorretos.');
  }
  limiteLogin.sucesso(req);
  const token = jwt.sign({ nome: u.nome, perfil: u.perfil }, config.jwtSecret, {
    subject: String(u.id), expiresIn: config.jwtExpiresIn,
  });
  res.json({ token, usuario: { id: u.id, nome: u.nome, perfil: u.perfil }, numGuiches: config.numGuiches });
}));

// ---------- Totem (anônimo) ----------
rotas.post('/senhas', assincrono(async (req, res) => {
  const senha = await senhas.emitir(String(req.body?.tipo ?? '').toUpperCase());
  res.status(201).json({ senha });
}));

// ---------- Painel (público) ----------
rotas.get('/painel', assincrono(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await senhas.painel());
}));

// ---------- Atendimento (autenticado) ----------
const atendimento = Router();
atendimento.use(autenticar);
atendimento.get('/atual', assincrono(async (req, res) => {
  res.json({ senha: await senhas.senhaAtivaDoAtendente(req.usuario.id) });
}));
atendimento.get('/fila', assincrono(async (_req, res) => res.json(await senhas.resumoDaFila())));
atendimento.post('/chamar-proxima', assincrono(async (req, res) => {
  res.json(await senhas.chamarProxima(req.usuario, req.body?.guiche));
}));
atendimento.post('/:id/chamar-novamente', assincrono(async (req, res) => res.json(await senhas.chamarNovamente(Number(req.params.id), req.usuario))));
atendimento.post('/:id/iniciar', assincrono(async (req, res) => res.json(await senhas.iniciarAtendimento(Number(req.params.id), req.usuario))));
atendimento.post('/:id/finalizar', assincrono(async (req, res) => res.json(await senhas.finalizarAtendimento(Number(req.params.id), req.usuario))));
atendimento.post('/:id/nao-compareceu', assincrono(async (req, res) => res.json(await senhas.registrarNaoComparecimento(Number(req.params.id), req.usuario))));
rotas.use('/atendimento', atendimento);

// ---------- Gestor: relatórios, desempenho e cadastros ----------
rotas.get('/relatorios', autenticar, exigirGestor, assincrono(async (req, res) => {
  res.json(await gerarRelatorio({ tipo: req.query.tipo ?? 'diario', data: req.query.data, mes: req.query.mes }));
}));
rotas.get('/desempenho', autenticar, exigirGestor, assincrono(async (_req, res) => res.json(await desempenhoDoDia())));

rotas.get('/usuarios', autenticar, exigirGestor, assincrono(async (_req, res) => {
  const [rows] = await pool.execute('SELECT id, nome, usuario, perfil, ativo FROM usuarios ORDER BY nome');
  res.json({ usuarios: rows });
}));
rotas.post('/usuarios', autenticar, exigirGestor, assincrono(async (req, res) => {
  const { nome, usuario, senha, perfil = 'ATENDENTE' } = req.body ?? {};
  if (!nome || !usuario || !senha) throw new ErroHttp(400, 'Informe nome, usuário e senha.');
  if (String(senha).length < 8) throw new ErroHttp(400, 'A senha deve ter ao menos 8 caracteres.');
  if (!['ATENDENTE', 'GESTOR'].includes(perfil)) throw new ErroHttp(400, 'Perfil inválido.');
  const hash = await bcrypt.hash(String(senha), 10);
  try {
    const [r] = await pool.execute('INSERT INTO usuarios (nome, usuario, senha_hash, perfil) VALUES (?,?,?,?)',
      [String(nome).trim(), String(usuario).toLowerCase().trim(), hash, perfil]);
    res.status(201).json({ id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ErroHttp(409, 'Já existe um usuário com esse login.');
    throw e;
  }
}));
rotas.patch('/usuarios/:id/ativo', autenticar, exigirGestor, assincrono(async (req, res) => {
  if (Number(req.params.id) === req.usuario.id) throw new ErroHttp(400, 'Você não pode desativar a si mesmo.');
  await pool.execute('UPDATE usuarios SET ativo = ? WHERE id = ?', [req.body?.ativo ? 1 : 0, Number(req.params.id)]);
  res.json({ ok: true });
}));
