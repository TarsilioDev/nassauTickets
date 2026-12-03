import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { falar, audioSuportado } from '../services/audio.js';
import { NOMES_TIPO } from '../services/formatadores.js';
import Aviso from '../components/Aviso.jsx';

const ROTULOS = {
  CHAMADA: 'Chamada — aguardando o cliente',
  CHAMADA_NOVAMENTE: 'Última chamada feita',
  EM_ATENDIMENTO: 'Em atendimento',
};

export default function Atendimento() {
  const { numGuiches } = useAuth();
  const [guiche, setGuiche] = useState(() => localStorage.getItem('nassau.guiche') ?? '1');
  const [atual, setAtual] = useState(null);
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [audioLocal, setAudioLocal] = useState(false);
  const { dados: fila, offline } = usePolling(api.fila, 3000);

  useEffect(() => { localStorage.setItem('nassau.guiche', guiche); }, [guiche]);
  useEffect(() => {
    api.atual().then((r) => setAtual(r.senha)).catch((e) => setErro(e.message));
  }, []);

  const executar = useCallback(async (acao, { tocar = false } = {}) => {
    setErro(''); setInfo(''); setOcupado(true);
    try {
      const r = await acao();
      if (r.senha === null) { setAtual(null); setInfo(r.mensagem ?? 'Não há senhas aguardando.'); } else setAtual(r.senha);
      if (tocar && audioLocal && r.audio) falar(r.audio);
      return r;
    } catch (e) {
      setErro(e.offline ? 'Servidor indisponível. Nada foi alterado; tente novamente em instantes.' : e.message);
      return null;
    } finally {
      setOcupado(false);
    }
  }, [audioLocal]);

  const chamar = () => executar(() => api.chamarProxima(guiche), { tocar: true });
  const chamarNovamente = () => executar(() => api.chamarNovamente(atual.id), { tocar: true });
  const iniciar = () => executar(() => api.iniciar(atual.id));
  const finalizar = async () => {
    const r = await executar(() => api.finalizar(atual.id));
    if (r) { setAtual(null); setInfo(`Atendimento ${atual.codigo} finalizado.`); }
  };
  const naoCompareceu = async () => {
    const r = await executar(() => api.naoCompareceu(atual.id));
    if (r) { setAtual(null); setInfo(`Senha ${atual.codigo} marcada como não compareceu.`); }
  };

  return (
    <>
      <h1>Atendimento</h1>
      {offline && <Aviso>Sem conexão com o servidor. As ações ficam indisponíveis até a conexão voltar.</Aviso>}
      <div className="grade-atendimento">
        <section className="cartao" aria-labelledby="t-guiche">
          <h2 id="t-guiche">Seu guichê</h2>
          <label>Número do guichê
            <select value={guiche} onChange={(e) => setGuiche(e.target.value)} disabled={!!atual}>
              {Array.from({ length: numGuiches }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </select>
          </label>
          {audioSuportado() && (
            <label className="linha">
              <input type="checkbox" checked={audioLocal} onChange={(e) => setAudioLocal(e.target.checked)} />
              Tocar áudio das chamadas neste computador
            </label>
          )}
          <h2>Fila de hoje</h2>
          {fila ? (
            <dl className="contagem">
              <div><dt>Prioritárias</dt><dd>{fila.aguardando.SP}</dd></div>
              <div><dt>Exames</dt><dd>{fila.aguardando.SE}</dd></div>
              <div><dt>Gerais</dt><dd>{fila.aguardando.SG}</dd></div>
            </dl>
          ) : <p>Carregando…</p>}
        </section>

        <section className="cartao" aria-labelledby="t-atual" aria-live="polite">
          <h2 id="t-atual">Senha em andamento</h2>
          {atual ? (
            <>
              <p className="codigo-grande">{atual.codigo}</p>
              <p>{NOMES_TIPO[atual.tipo]} · Guichê {atual.guiche} · <strong>{ROTULOS[atual.estado]}</strong></p>
            </>
          ) : <p>Nenhuma senha em andamento.</p>}
          <Aviso>{erro}</Aviso>
          <Aviso tipo="info">{info}</Aviso>
          <div className="acoes">
            <button className="btn" onClick={chamar} disabled={ocupado || !!atual || offline}>Chamar próxima</button>
            <button className="btn btn-sec" onClick={chamarNovamente} disabled={ocupado || atual?.estado !== 'CHAMADA'}>Chamar novamente</button>
            <button className="btn" onClick={iniciar} disabled={ocupado || !['CHAMADA', 'CHAMADA_NOVAMENTE'].includes(atual?.estado)}>Iniciar atendimento</button>
            <button className="btn" onClick={finalizar} disabled={ocupado || atual?.estado !== 'EM_ATENDIMENTO'}>Finalizar atendimento</button>
            <button className="btn btn-perigo" onClick={naoCompareceu} disabled={ocupado || atual?.estado !== 'CHAMADA_NOVAMENTE'}>Cliente não compareceu</button>
          </div>
          <p className="dica">Após duas chamadas sem resposta, marque “Cliente não compareceu” para passar à próxima senha.</p>
        </section>
      </div>
    </>
  );
}
