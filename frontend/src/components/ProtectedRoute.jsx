import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';

export default function ProtectedRoute({ gestor = false, children }) {
  const { usuario } = useAuth();
  const local = useLocation();
  if (!usuario) return <Navigate to="/login" state={{ de: local.pathname }} replace />;
  if (gestor && usuario.perfil !== 'GESTOR') {
    return <p role="alert" className="aviso aviso-erro">Acesso restrito ao gestor.</p>;
  }
  return children;
}
