import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Home() {
  const { usuario } = useAuth();
  return (
    <>
      <h1>Atendimento do laboratório</h1>
      <p className="lead">Escolha a tela que deseja abrir. Totem e painel funcionam sem login.</p>
      <ul className="atalhos">
        <li><Link to="/totem"><strong>Totem do cliente</strong><span>Retire sua senha prioritária, geral ou de exames.</span></Link></li>
        <li><Link to="/painel"><strong>Painel de chamadas</strong><span>As 5 últimas senhas chamadas, com o guichê.</span></Link></li>
        <li><Link to={usuario ? '/atendimento' : '/login'}><strong>Guichê de atendimento</strong><span>Chame, inicie e finalize atendimentos.</span></Link></li>
        {usuario?.perfil === 'GESTOR' && (
          <li><Link to="/relatorios"><strong>Relatórios</strong><span>Diário, mensal, auditoria e desempenho.</span></Link></li>
        )}
      </ul>
    </>
  );
}
