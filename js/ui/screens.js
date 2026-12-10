/*
 * Troca de telas (menu, nomes, partida) e o tabuleiro decorativo do menu.
 * Depende de: constants.js
 */

// ---------------------------------------------------------------------
// Elementos de tela
// ---------------------------------------------------------------------
const screens = {
  menu: document.getElementById('screen-menu'),
  names: document.getElementById('screen-names'),
  game: document.getElementById('screen-game')
};
function showScreen(name){
  Object.values(screens).forEach(el => el.classList.remove('show'));
  screens[name].classList.add('show');
  if (name === 'menu') renderMenuDeco();
}

// Tabuleiro decorativo do menu (só computador): uma partida "no meio",
// com casas sorteadas a cada visita; nunca completo.
function renderMenuDeco(){
  document.querySelectorAll('.menu-deco').forEach((el) => {
  const idx = Array.from({ length: 81 }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const total = 26 + Math.floor(Math.random() * 14);
  const put = {};
  idx.slice(0, total).forEach((cell, k) => { put[cell] = k % 2 === 0 ? 'X' : 'O'; });
  let html = '<div class="board">';
  for (let q = 0; q < 9; q++){
    html += '<div class="quadrant">';
    for (let c = 0; c < 9; c++){
      const v = put[q * 9 + c];
      html += '<div class="cell' + (v ? ' filled ' + v.toLowerCase() : '') + '" data-num="' + (c + 1) + '"' +
        (c === 6 ? ' data-quad="' + QUADRANT_LETTERS[q].toUpperCase() + '"' : '') + '></div>';
    }
    html += '</div>';
  }
  el.innerHTML = html + '</div>';
  pencilGridLines(el.querySelector('.board'));
  el.querySelectorAll('.quadrant').forEach((qEl, q) => qEl.querySelectorAll('.cell').forEach((cEl, c) => {
    const v = put[q * 9 + c];
    if (v) cEl.appendChild(pencilSymbol(v, q * 9 + c));
  }));
  });
}
renderMenuDeco();
