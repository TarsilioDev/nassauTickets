const BASE = import.meta.env.VITE_API_URL ?? '/api';
const CHAVE_TOKEN = 'nassau.token';

export class ApiError extends Error {
  constructor(mensagem, { status = 0, offline = false } = {}) {
    super(mensagem);
    this.status = status;
    this.offline = offline; // true quando o backend/banco está inacessível
  }
}

export const tokenAtual = () => sessionStorage.getItem(CHAVE_TOKEN);
export const guardarToken = (t) => (t ? sessionStorage.setItem(CHAVE_TOKEN, t) : sessionStorage.removeItem(CHAVE_TOKEN));

async function request(caminho, { metodo = 'GET', corpo, timeout = 6000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const token = tokenAtual();
  try {
    const resp = await fetch(`${BASE}${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: ctrl.signal,
    });
    const dados = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const offline = resp.status === 503 || resp.status === 502 || resp.status === 504;
      if (resp.status === 401 && token) window.dispatchEvent(new Event('nassau:sessao-expirada'));
      throw new ApiError(dados.erro ?? `Erro ${resp.status}`, { status: resp.status, offline });
    }
    return dados;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('Sem conexão com o servidor.', { offline: true });
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  saude: () => request('/saude', { timeout: 4000 }),
  login: (usuario, senha) => request('/auth/login', { metodo: 'POST', corpo: { usuario, senha } }),
  emitirSenha: (tipo) => request('/senhas', { metodo: 'POST', corpo: { tipo } }),
  painel: () => request('/painel', { timeout: 4000 }),
  fila: () => request('/atendimento/fila'),
  atual: () => request('/atendimento/atual'),
  chamarProxima: (guiche) => request('/atendimento/chamar-proxima', { metodo: 'POST', corpo: { guiche } }),
  chamarNovamente: (id) => request(`/atendimento/${id}/chamar-novamente`, { metodo: 'POST' }),
  iniciar: (id) => request(`/atendimento/${id}/iniciar`, { metodo: 'POST' }),
  finalizar: (id) => request(`/atendimento/${id}/finalizar`, { metodo: 'POST' }),
  naoCompareceu: (id) => request(`/atendimento/${id}/nao-compareceu`, { metodo: 'POST' }),
  relatorio: (params) => request(`/relatorios?${new URLSearchParams(params)}`, { timeout: 15000 }),
  desempenho: () => request('/desempenho'),
  usuarios: () => request('/usuarios'),
  criarUsuario: (dados) => request('/usuarios', { metodo: 'POST', corpo: dados }),
  alterarAtivo: (id, ativo) => request(`/usuarios/${id}/ativo`, { metodo: 'PATCH', corpo: { ativo } }),
};
