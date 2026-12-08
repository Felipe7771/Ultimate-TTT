/*
 * Modo Caos na interface: armar o Impostor, aviso de tática e mini-ícones dos cartões.
 * Depende de: elements.js, state.js
 */

function toggleImpostor(){
  impostorArmed = !impostorArmed;
  if (lastRendered) renderGame(lastRendered.state, lastRendered.ctx);
}

function flashTactic(type, owner){
  const info = TACTIC_INFO[type];
  if (!info) return;
  const el = document.createElement('div');
  el.className = 'tactic-flash';
  el.textContent = t(info.key);
  el.style.color = owner === 'X' ? 'var(--x-color)' : 'var(--o-color)';
  boardWrap.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

btnImpostor.addEventListener('click', toggleImpostor);

// Mini-ícones 3×3 dos cards do Modo Caos (data-marks="índice:símbolo,...").
document.querySelectorAll('.tc-icon').forEach((icon) => {
  const marks = {};
  (icon.dataset.marks || '').split(',').forEach((pair) => {
    const [i, m] = pair.split(':');
    if (m) marks[i] = m;
  });
  const hl = (icon.dataset.hl || '').split(',');
  for (let i = 0; i < 9; i++){
    const cell = document.createElement('div');
    cell.className = 'tc-cell';
    if (marks[i]){
      cell.classList.add(marks[i]);
      cell.textContent = marks[i].toUpperCase();
      if (hl.includes(String(i))) cell.classList.add('hl');
    }
    icon.appendChild(cell);
  }
});
