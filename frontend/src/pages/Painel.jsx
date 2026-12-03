import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { usePolling } from '../hooks/usePolling.js';
import { audioSuportado, falar } from '../services/audio.js';
import { NOMES_TIPO, hora } from '../services/formatadores.js';

const CACHE = 'nassau.painel.cache';

function lerCache() {
  try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; }
}

export default function Painel() {
  const { dados, offline, erro, ultimoSucesso } = usePolling(api.painel, 2000);
  const [audioLigado, setAudioLigado] = useState(false);
  const ultimaChamada = useRef(null);

  // Recuperação de falhas: guarda o último painel válido e o exibe se o backend cair.
  useEffect(() => {
    if (dados) { try { localStorage.setItem(CACHE, JSON.stringify(dados)); } catch { /* sem espaço */ } }
  }, [dados]);
  const exibido = dados ?? lerCache();
  const chamadas = exibido?.chamadas ?? [];

  // Áudio: toca somente quando surge uma chamada nova (ou "Chamar novamente").
  useEffect(() => {
    const topo = dados?.chamadas?.[0];
    if (!topo) return;
    const chave = `${topo.codigo}|${topo.chamadaEm}`;
    if (ultimaChamada.current === null) { ultimaChamada.current = chave; return; } // não repete ao abrir
    if (chave !== ultimaChamada.current) {
      ultimaChamada.current = chave;
      if (audioLigado) falar(topo.audio);
    }
  }, [dados, audioLigado]);

  const [principal, ...anteriores] = chamadas;

  return (
    <main className="painel">
      <div className="painel-topo">
        <Link to="/" className="voltar">Sair do painel</Link>
        {audioSuportado() && (
          <button className="btn btn-sec" aria-pressed={audioLigado} onClick={() => { setAudioLigado((v) => !v); if (!audioLigado) falar('Áudio ativado.'); }}>
            {audioLigado ? 'Desligar áudio' : 'Ativar áudio'}
          </button>
        )}
      </div>

      {offline && (
        <p className="painel-alerta" role="alert">
          Sistema em recuperação. Exibindo a última informação recebida
          {ultimoSucesso ? ` às ${ultimoSucesso.toLocaleTimeString('pt-BR')}` : ''}. Dirija-se à recepção se necessário.
        </p>
      )}
      {!offline && erro && <p className="painel-alerta" role="alert">{erro.message}</p>}

      <section className="painel-atual" aria-live="polite" aria-atomic="true">
        {principal ? (
          <>
            <h1>{principal.ultimaChamada ? 'Última chamada' : 'Chamando agora'}</h1>
            <p className="painel-codigo">{principal.codigo}</p>
            <p className="painel-guiche">Guichê <strong>{principal.guiche}</strong></p>
            <p className="painel-tipo">{NOMES_TIPO[principal.tipo]}</p>
          </>
        ) : (
          <h1>Aguardando as primeiras chamadas</h1>
        )}
      </section>

      <section className="painel-historico" aria-label="Senhas chamadas anteriormente">
        <h2>Últimas chamadas</h2>
        {anteriores.length === 0 && <p>Nenhuma chamada anterior.</p>}
        <ol>
          {anteriores.map((c) => (
            <li key={`${c.codigo}${c.chamadaEm}`}>
              <span className="h-codigo">{c.codigo}</span>
              <span>Guichê {c.guiche}</span>
              <span>{hora(c.chamadaEm)}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
