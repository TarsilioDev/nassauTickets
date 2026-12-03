import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import Aviso from '../components/Aviso.jsx';

export default function Login() {
  const { entrar } = useAuth();
  const navigate = useNavigate();
  const local = useLocation();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(usuario.trim(), senha);
      navigate(local.state?.de ?? '/atendimento', { replace: true });
    } catch (err) {
      setErro(err.offline ? 'Servidor indisponível no momento. Tente novamente em instantes.' : err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={enviar} aria-labelledby="titulo-login">
      <h1 id="titulo-login">Entrar</h1>
      <p>Acesso exclusivo para atendente e gestor.</p>
      <label>Usuário
        <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" required autoFocus />
      </label>
      <label>Senha
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
      </label>
      <Aviso>{erro}</Aviso>
      <button className="btn" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
