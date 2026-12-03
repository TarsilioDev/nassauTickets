// Áudio das chamadas usando a Web Speech API do navegador (sem dependências).
export const audioSuportado = () => 'speechSynthesis' in window;

export function falar(texto) {
  if (!audioSuportado() || !texto) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'pt-BR';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}
