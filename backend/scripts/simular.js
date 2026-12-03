// Simula um dia de atendimento via API (útil para demonstrar painel, relatórios e desempenho).
// Uso: npm run simular            (precisa do backend no ar e EXPEDIENTE_ATIVO=false fora do horário)
// Variáveis: API (padrão http://localhost:3001/api), N (senhas, padrão 30), ESCALA (padrão 0.02:
// 1 min simulado = 1,2 s reais), ADMIN_USUARIO/ADMIN_SENHA, GUICHES (padrão 3).
const API = process.env.API ?? 'http://localhost:3001/api';
const N = Number(process.env.N ?? 30);
const ESCALA = Number(process.env.ESCALA ?? 0.02);
const GUICHES = Number(process.env.GUICHES ?? 3);
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);

async function req(caminho, { metodo = 'GET', corpo, token } = {}) {
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${caminho}: ${dados.erro ?? r.status}`);
  return dados;
}

// Tempo médio por tipo (minutos), conforme a especificação
function tmMinutos(tipo) {
  if (tipo === 'SG') return rnd(2, 8);                    // 5 ± 3
  if (tipo === 'SP') return rnd(10, 20);                  // 15 ± 5
  return Math.random() < 0.95 ? 1 : 5;                    // SE: 1 min (95%) ou 5 min (5%)
}

const { token } = await req('/auth/login', {
  metodo: 'POST',
  corpo: { usuario: process.env.ADMIN_USUARIO ?? 'gestor', senha: process.env.ADMIN_SENHA ?? 'gestor123' },
});
// O mesmo usuário abre vários guichês (cada guichê é uma "mesa"); o backend impede senhas duplicadas.
console.log(`Emitindo ${N} senhas...`);
for (let i = 0; i < N; i++) {
  const x = Math.random();
  const tipo = x < 0.2 ? 'SP' : x < 0.75 ? 'SG' : 'SE';
  await req('/senhas', { metodo: 'POST', corpo: { tipo } });
}

let atendidas = 0; let ausentes = 0;
async function guiche(numero, usuarioToken) {
  for (;;) {
    let r;
    try { r = await req('/atendimento/chamar-proxima', { metodo: 'POST', token: usuarioToken, corpo: { guiche: numero } }); }
    catch (e) { if (/em andamento|em uso/.test(e.message)) { await dorme(300); continue; } throw e; }
    if (!r.senha) return;
    const { id, tipo } = r.senha;
    await dorme(300);
    if (Math.random() < 0.05) {                           // ~5% não comparecem
      await req(`/atendimento/${id}/chamar-novamente`, { metodo: 'POST', token: usuarioToken });
      await req(`/atendimento/${id}/nao-compareceu`, { metodo: 'POST', token: usuarioToken });
      ausentes++; continue;
    }
    await req(`/atendimento/${id}/iniciar`, { metodo: 'POST', token: usuarioToken });
    await dorme(tmMinutos(tipo) * 60_000 * ESCALA);
    await req(`/atendimento/${id}/finalizar`, { metodo: 'POST', token: usuarioToken });
    atendidas++;
  }
}
// Para ter vários atendentes simultâneos, crie usuários extras (POST /usuarios) e informe
// TOKENS="token1,token2". Sem isso, roda um guichê por vez com o usuário gestor.
const tokens = (process.env.TOKENS ?? token).split(',');
await Promise.all(tokens.slice(0, GUICHES).map((t, i) => guiche(i + 1, t)));
console.log(`Concluído: ${atendidas} atendidas, ${ausentes} não compareceram.`);
