/* Aplica o tema salvo (ou o do aparelho) antes de desenhar a página. Fica no <head>. */

// Tema: escolha salva; sem escolha, segue o aparelho.
(function(){
  var t = null;
  try { t = localStorage.getItem('uttt-tema'); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
})();
