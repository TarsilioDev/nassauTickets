import { Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Totem from './pages/Totem.jsx';
import Painel from './pages/Painel.jsx';
import Login from './pages/Login.jsx';
import Atendimento from './pages/Atendimento.jsx';
import Relatorios from './pages/Relatorios.jsx';
import Cadastros from './pages/Cadastros.jsx';

export default function App() {
  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <Routes>
        {/* Painel e totem usam a tela inteira, sem cabeçalho */}
        <Route path="/painel" element={<Painel />} />
        <Route path="/totem" element={<Totem />} />
        <Route
          path="*"
          element={
            <>
              <Header />
              <main id="conteudo" className="pagina" tabIndex={-1}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/atendimento" element={<ProtectedRoute><Atendimento /></ProtectedRoute>} />
                  <Route path="/relatorios" element={<ProtectedRoute gestor><Relatorios /></ProtectedRoute>} />
                  <Route path="/cadastros" element={<ProtectedRoute gestor><Cadastros /></ProtectedRoute>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
            </>
          }
        />
      </Routes>
    </>
  );
}
