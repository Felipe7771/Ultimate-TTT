/* Aplica o tema salvo (ou o do aparelho) antes de desenhar a página. Fica no <head>. */

// Tema: escolha salva; sem escolha, segue o aparelho.
(function(){
  var t = null;
  try { t = localStorage.getItem('uttt-tema'); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
})();

// Personalização salva (ícones e cores); valores desconhecidos caem no padrão.
(function(){
  var ic = null, pal = null;
  try { ic = localStorage.getItem('uttt-icons'); pal = localStorage.getItem('uttt-palette'); } catch (e) {}
  document.documentElement.dataset.icons = ic === 'shapes' ? 'shapes' : 'classic';
  document.documentElement.dataset.palette = (pal === 'green' || pal === 'pink') ? pal : 'default';
})();
