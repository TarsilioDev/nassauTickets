import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { usePolling } from '../hooks/usePolling.js';

const OPCOES = [
  { tipo: 'SP', titulo: 'Atendimento prioritário', detalhe: 'Idosos, gestantes, pessoas com deficiência e lactantes', classe: 'op-sp' },
  { tipo: 'SG', titulo: 'Atendimento geral', detalhe: 'Coleta de exames e demais serviços', classe: 'op-sg' },
  { tipo: 'SE', titulo: 'Retirada de exames', detalhe: 'Para quem vai apenas buscar resultados', classe: 'op-se' },
];

export default function Totem() {
  const [emitida, setEmitida] = useState(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // Verifica a saúde do backend/banco; sem ele o totem não oferece botões que falhariam.
  const { offline, erro: erroSaude } = usePolling(api.saude, 8000);
  const indisponivel = offline;

  useEffect(() => {
    if (!emitida) return undefined;
    const t = setTimeout(() => setEmitida(null), 10000);
    return () => clearTimeout(t);
  }, [emitida]);

  async function emitir(tipo) {
    setErro('');
    setOcupado(true);
    try {
      const { senha } = await api.emitirSenha(tipo);
      setEmitida(senha);
    } catch (e) {
      setErro(e.offline
        ? 'Não foi possível emitir a senha agora. Procure a recepção.'
        : e.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="totem">
      <Link to="/" className="voltar">Sair do totem</Link>
      {emitida ? (
        <section className="senha-emitida" aria-live="assertive">
          <p>Sua senha é</p>
          <strong className="codigo-grande">{emitida.codigo}</strong>
          <p>Aguarde ser chamado no painel. Esta tela volta ao início sozinha.</p>
          <button className="btn" onClick={() => setEmitida(null)}>Nova senha</button>
        </section>
      ) : (
        <>
          <h1>Toque para retirar sua senha</h1>
          {(indisponivel || erro) && (
            <p className="aviso aviso-erro" role="alert">
              {indisponivel ? 'Totem temporariamente indisponível. Procure a recepção.' : erro}
            </p>
          )}
          {!indisponivel && erroSaude && !erro && <p className="aviso aviso-info" role="status">{erroSaude.message}</p>}
          <div className="opcoes">
            {OPCOES.map((o) => (
              <button key={o.tipo} className={`opcao ${o.classe}`} disabled={ocupado || indisponivel} onClick={() => emitir(o.tipo)}>
                <span>{o.titulo}</span>
                <small>{o.detalhe}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
