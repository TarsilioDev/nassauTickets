import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import Aviso from '../components/Aviso.jsx';

const VAZIO = { nome: '', usuario: '', senha: '', perfil: 'ATENDENTE' };

export default function Cadastros() {
  const { usuario: eu } = useAuth();
  const [lista, setLista] = useState([]);
  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  const carregar = useCallback(() => {
    api.usuarios().then((r) => setLista(r.usuarios)).catch((e) => setErro(e.message));
  }, []);
  useEffect(carregar, [carregar]);

  const campo = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function criar(e) {
    e.preventDefault();
    setErro(''); setOk('');
    try {
      await api.criarUsuario(form);
      setForm(VAZIO);
      setOk('Usuário cadastrado.');
      carregar();
    } catch (err) { setErro(err.message); }
  }

  async function alternar(u) {
    setErro('');
    try { await api.alterarAtivo(u.id, !u.ativo); carregar(); } catch (err) { setErro(err.message); }
  }

  return (
    <>
      <h1>Cadastros</h1>
      <form className="cartao formulario" onSubmit={criar}>
        <h2>Novo usuário</h2>
        <label>Nome<input value={form.nome} onChange={campo('nome')} required /></label>
        <label>Usuário (login)<input value={form.usuario} onChange={campo('usuario')} autoComplete="off" required /></label>
        <label>Senha (mínimo 8 caracteres)<input type="password" value={form.senha} onChange={campo('senha')} minLength={8} autoComplete="new-password" required /></label>
        <label>Perfil
          <select value={form.perfil} onChange={campo('perfil')}>
            <option value="ATENDENTE">Atendente</option>
            <option value="GESTOR">Gestor</option>
          </select>
        </label>
        <Aviso>{erro}</Aviso>
        <Aviso tipo="ok">{ok}</Aviso>
        <button className="btn">Cadastrar</button>
      </form>

      <h2>Usuários</h2>
      <div className="tabela-rolavel">
        <table>
          <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Situação</th><th><span className="so-leitor">Ação</span></th></tr></thead>
          <tbody>
            {lista.map((u) => (
              <tr key={u.id}>
                <td>{u.nome}</td><td>{u.usuario}</td><td>{u.perfil}</td><td>{u.ativo ? 'Ativo' : 'Inativo'}</td>
                <td>{u.id !== eu.id && <button className="btn btn-sec" onClick={() => alternar(u)}>{u.ativo ? 'Desativar' : 'Reativar'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
