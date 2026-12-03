import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Header() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="cabecalho">
      <NavLink to="/" className="marca" aria-label="nassauTickets, página inicial">
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="7" fill="#F5B700" />
          <path d="M9 11h14v4a2 2 0 0 0 0 4v4H9v-4a2 2 0 0 0 0-4z" fill="#0E5A66" />
        </svg>
        nassauTickets
      </NavLink>
      <nav aria-label="Principal">
        <NavLink to="/totem">Totem</NavLink>
        <NavLink to="/painel">Painel</NavLink>
        {usuario && <NavLink to="/atendimento">Atendimento</NavLink>}
        {usuario?.perfil === 'GESTOR' && <NavLink to="/relatorios">Relatórios</NavLink>}
        {usuario?.perfil === 'GESTOR' && <NavLink to="/cadastros">Cadastros</NavLink>}
      </nav>
      <div className="sessao">
        {usuario ? (
          <>
            <span>{usuario.nome}</span>
            <button className="btn btn-sec" onClick={() => { sair(); navigate('/'); }}>Sair</button>
          </>
        ) : (
          <NavLink to="/login" className="btn btn-sec">Entrar</NavLink>
        )}
      </div>
    </header>
  );
}
