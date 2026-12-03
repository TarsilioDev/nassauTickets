import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { rotas } from './routes/index.js';
import { tratadorDeErros } from './erros.js';
import { descartarPendentes } from './services/senhaService.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cors({ origin: config.corsOrigin.split(',') }));
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
  next();
});
app.use(express.json({ limit: '50kb' }));
app.use('/api', rotas);
app.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.use(tratadorDeErros);

app.listen(config.port, () => {
  console.log(`nassauTickets API em http://localhost:${config.port}/api (expediente ${config.horaInicio}h-${config.horaFim}h)`);
});

// Rotina de fim de expediente: descarta senhas que sobraram na fila.
async function varredura() {
  try {
    const n = await descartarPendentes();
    if (n) console.log(`[expediente] ${n} senha(s) descartada(s).`);
  } catch (e) {
    console.warn('[expediente] varredura adiada:', e.code ?? e.message);
  }
}
setInterval(varredura, 60_000).unref();
varredura();

process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
