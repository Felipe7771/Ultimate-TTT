/*
 * Enquadramento do tabuleiro na altura da janela (computador).
 * Depende de: screens.js, elements.js
 */

// ---------------------------------------------------------------------
// Enquadramento (computador): o tabuleiro ocupa a altura que sobra depois
// do restante da coluna, entre 330 e 560px.
// ---------------------------------------------------------------------
const FIT_QUERY = window.matchMedia('(min-width: 761px) and (max-width: 1099px) and (hover: hover) and (pointer: fine)');
const mainCol = document.querySelector('#screen-game .main-col');
let fitFrame = 0;
function fitBoard(){
  fitFrame = 0;
  if (!FIT_QUERY.matches){ screens.game.style.removeProperty('--fit'); return; }
  if (!mainCol.offsetHeight) return; // tela da partida escondida
  const css = getComputedStyle(document.body);
  const around = mainCol.offsetHeight - boardWrap.offsetHeight +
    parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
  const size = Math.max(330, Math.min(560, Math.floor(window.innerHeight - around))) + 'px';
  if (screens.game.style.getPropertyValue('--fit') !== size) screens.game.style.setProperty('--fit', size);
}
function scheduleFit(){ if (!fitFrame) fitFrame = requestAnimationFrame(fitBoard); }
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleFit).observe(mainCol);
window.addEventListener('resize', scheduleFit);
