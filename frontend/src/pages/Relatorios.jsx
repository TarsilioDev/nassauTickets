import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Aviso from '../components/Aviso.jsx';
import { NOMES_TIPO, baixarCsv, dataHora, mmss } from '../services/formatadores.js';

const hoje = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local

export default function Relatorios() {
  const [tipo, setTipo] = useState('diario');
  const [data, setData] = useState(hoje());
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const [rel, setRel] = useState(null);
  const [desempenho, setDesempenho] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function gerar(e) {
    e?.preventDefault();
    setErro(''); setCarregando(true);
    try {
      setRel(await api.relatorio(tipo === 'diario' ? { tipo, data } : { tipo, mes }));
    } catch (err) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    gerar();
    api.desempenho().then(setDesempenho).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportarDetalhado = () => baixarCsv(`senhas-${rel.inicio}_${rel.fim}.csv`, [
    ['Senha', 'Tipo', 'Estado', 'Emissão', 'Atendimento', 'Guichê'],
    ...rel.detalhado.map((r) => [r.codigo, r.tipo, r.estado, dataHora(r.emitidaEm), dataHora(r.atendimentoEm), r.guiche]),
  ]);
  const exportarAuditoria = () => baixarCsv(`auditoria-${rel.inicio}_${rel.fim}.csv`, [
    ['Atendente', 'Guichê', 'Senha', '1ª chamada', '2ª chamada', 'Início', 'Fim'],
    ...rel.auditoria.map((r) => [r.atendente, r.guiche, r.senha, dataHora(r.primeiraChamada), dataHora(r.segundaChamada), dataHora(r.inicioAtendimento), dataHora(r.fimAtendimento)]),
  ]);

  return (
    <>
      <h1>Relatórios</h1>
      <form className="filtros" onSubmit={gerar}>
        <label>Período
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="diario">Diário</option>
            <option value="mensal">Mensal</option>
          </select>
        </label>
        {tipo === 'diario'
          ? <label>Dia<input type="date" value={data} onChange={(e) => setData(e.target.value)} required /></label>
          : <label>Mês<input type="month" value={mes} onChange={(e) => setMes(e.target.value)} required /></label>}
        <button className="btn" disabled={carregando}>{carregando ? 'Gerando…' : 'Gerar relatório'}</button>
        {rel && <button type="button" className="btn btn-sec" onClick={() => window.print()}>Imprimir</button>}
      </form>
      <Aviso>{erro}</Aviso>

      {rel && (
        <>
          <h2>{rel.titulo}</h2>
          <dl className="contagem grande">
            <div><dt>Emitidas</dt><dd>{rel.resumo.emitidas}</dd></div>
            <div><dt>Atendidas</dt><dd>{rel.resumo.atendidas}</dd></div>
            <div><dt>Tempo médio</dt><dd>{mmss(rel.resumo.tempoMedioSegundos)}</dd></div>
            <div><dt>Não compareceram</dt><dd>{rel.resumo.taxaNaoComparecimento}%</dd></div>
          </dl>

          <h3>Por prioridade</h3>
          <div className="tabela-rolavel">
            <table>
              <thead><tr><th>Tipo</th><th>Emitidas</th><th>Atendidas</th><th>Não compareceram</th><th>Descartadas</th><th>Tempo médio</th></tr></thead>
              <tbody>
                {Object.entries(rel.porTipo).map(([t, v]) => (
                  <tr key={t}><td>{t} — {NOMES_TIPO[t]}</td><td>{v.emitidas}</td><td>{v.atendidas}</td><td>{v.naoCompareceu}</td><td>{v.descartadas}</td><td>{mmss(v.tempoMedioSegundos)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Relatório detalhado das senhas</h3>
          <button className="btn btn-sec nao-imprimir" onClick={exportarDetalhado}>Baixar CSV</button>
          <div className="tabela-rolavel">
            <table>
              <thead><tr><th>Senha</th><th>Tipo</th><th>Estado</th><th>Emissão</th><th>Atendimento</th><th>Guichê</th></tr></thead>
              <tbody>
                {rel.detalhado.map((r) => (
                  <tr key={r.codigo}><td>{r.codigo}</td><td>{r.tipo}</td><td>{r.estado}</td><td>{dataHora(r.emitidaEm)}</td><td>{dataHora(r.atendimentoEm)}</td><td>{r.guiche}</td></tr>
                ))}
                {rel.detalhado.length === 0 && <tr><td colSpan={6}>Nenhuma senha no período.</td></tr>}
              </tbody>
            </table>
          </div>

          <h3>Relatório de auditoria</h3>
          <button className="btn btn-sec nao-imprimir" onClick={exportarAuditoria}>Baixar CSV</button>
          <div className="tabela-rolavel">
            <table>
              <thead><tr><th>Atendente</th><th>Guichê</th><th>Senha</th><th>1ª chamada</th><th>2ª chamada</th><th>Início</th><th>Fim</th></tr></thead>
              <tbody>
                {rel.auditoria.map((r) => (
                  <tr key={r.senha}><td>{r.atendente}</td><td>{r.guiche}</td><td>{r.senha}</td><td>{dataHora(r.primeiraChamada)}</td><td>{dataHora(r.segundaChamada)}</td><td>{dataHora(r.inicioAtendimento)}</td><td>{dataHora(r.fimAtendimento)}</td></tr>
                ))}
                {rel.auditoria.length === 0 && <tr><td colSpan={7}>Nenhuma chamada no período.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {desempenho && (
        <section className="nao-imprimir">
          <h2>Desempenho de hoje</h2>
          <p>Compara o tempo médio real com a meta da especificação (SP 15 min, SG 5 min, SE até 2 min) e mede a espera até a primeira chamada.</p>
          <div className="tabela-rolavel">
            <table>
              <thead><tr><th>Tipo</th><th>Emitidas</th><th>Atendidas</th><th>Espera média</th><th>Tempo médio</th><th>Meta</th><th>Situação</th></tr></thead>
              <tbody>
                {desempenho.porTipo.map((t) => {
                  const dentro = t.tempoMedioSegundos === null ? null : t.tempoMedioSegundos <= t.metaSegundos * 1.2;
                  return (
                    <tr key={t.tipo}>
                      <td>{t.tipo}</td><td>{t.emitidas}</td><td>{t.atendidas}</td>
                      <td>{mmss(t.esperaMediaSegundos)}</td><td>{mmss(t.tempoMedioSegundos)}</td><td>{mmss(t.metaSegundos)}</td>
                      <td>{dentro === null ? '—' : dentro ? 'Dentro da meta' : 'Acima da meta'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {desempenho.atendimentosPorHora.length > 0 && (
            <p>Atendimentos por hora: {desempenho.atendimentosPorHora.map((h) => `${h.hora}h: ${h.atendimentos}`).join(' · ')}</p>
          )}
        </section>
      )}
    </>
  );
}
