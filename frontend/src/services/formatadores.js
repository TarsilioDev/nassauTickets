export const NOMES_TIPO = { SP: 'Prioritária', SG: 'Geral', SE: 'Exames' };

export function mmss(segundos) {
  if (segundos === null || segundos === undefined) return '—';
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${m}min ${String(s).padStart(2, '0')}s`;
}

export const hora = (dt) => (dt ? String(dt).slice(11, 16) : '');
export const dataHora = (dt) => (dt ? `${String(dt).slice(8, 10)}/${String(dt).slice(5, 7)}/${String(dt).slice(0, 4)} ${String(dt).slice(11, 19)}` : '');

export function baixarCsv(nome, linhas) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = '\uFEFF' + linhas.map((l) => l.map(esc).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  a.click();
  URL.revokeObjectURL(url);
}
