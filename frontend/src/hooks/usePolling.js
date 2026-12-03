import { useEffect, useRef, useState } from 'react';

/**
 * Consulta `fn` periodicamente. Em falha, mantém o último dado, marca offline
 * e aumenta o intervalo (backoff até 10 s) até o backend voltar.
 */
export function usePolling(fn, intervaloMs = 2000, { ativo = true } = {}) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [ultimoSucesso, setUltimoSucesso] = useState(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!ativo) return undefined;
    let vivo = true;
    let timer;
    let falhas = 0;
    async function ciclo() {
      try {
        const d = await fnRef.current();
        if (!vivo) return;
        falhas = 0;
        setDados(d);
        setErro(null);
        setUltimoSucesso(new Date());
      } catch (e) {
        if (!vivo) return;
        falhas += 1;
        setErro(e);
      }
      if (vivo) timer = setTimeout(ciclo, Math.min(intervaloMs * (1 + falhas), 10000));
    }
    ciclo();
    return () => { vivo = false; clearTimeout(timer); };
  }, [intervaloMs, ativo]);

  return { dados, erro, offline: !!erro?.offline, ultimoSucesso };
}
