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
  var icons = ['shapes', 'stars', 'dots'], pals = ['green', 'pink', 'mono', 'cyan'];
  document.documentElement.dataset.icons = icons.indexOf(ic) >= 0 ? ic : 'classic';
  document.documentElement.dataset.palette = pals.indexOf(pal) >= 0 ? pal : 'default';
})();
