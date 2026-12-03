import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api, guardarToken, tokenAtual } from '../services/api.js';

const AuthContext = createContext(null);
const CHAVE_USUARIO = 'nassau.usuario';

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    try { return tokenAtual() ? JSON.parse(sessionStorage.getItem(CHAVE_USUARIO)) : null; } catch { return null; }
  });
  const [numGuiches, setNumGuiches] = useState(() => Number(sessionStorage.getItem('nassau.guiches') ?? 5));

  const sair = useCallback(() => {
    guardarToken(null);
    sessionStorage.removeItem(CHAVE_USUARIO);
    setUsuario(null);
  }, []);

  const entrar = useCallback(async (login, senha) => {
    const r = await api.login(login, senha);
    guardarToken(r.token);
    sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(r.usuario));
    sessionStorage.setItem('nassau.guiches', String(r.numGuiches));
    setNumGuiches(r.numGuiches);
    setUsuario(r.usuario);
    return r.usuario;
  }, []);

  useEffect(() => {
    window.addEventListener('nassau:sessao-expirada', sair);
    return () => window.removeEventListener('nassau:sessao-expirada', sair);
  }, [sair]);

  const valor = useMemo(() => ({ usuario, numGuiches, entrar, sair }), [usuario, numGuiches, entrar, sair]);
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
