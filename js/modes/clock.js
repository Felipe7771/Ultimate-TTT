/*
 * Modo de Tempo — o estado guarda só o tempo RESTANTE de cada jogador; o turno atual é
 * cronometrado a partir do instante em que apareceu na tela.
 * Depende de: elements.js, state.js, modes/local.js (em tempo de execução)
 */

let turnClock = null;     // { key, startedAt }
let clockTimer = null;    // só existe com o Modo de Tempo ligado (e some junto com a partida)
function startClockTimer(){ if (!clockTimer) clockTimer = setInterval(tickClocks, 200); }
function stopClockTimer(){ if (clockTimer){ clearInterval(clockTimer); clockTimer = null; } }

function filledCount(cells){ return (cells || []).filter((v) => v !== null).length; }

function formatClock(ms){
  const total = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

// Leitura atual dos relógios: { X, O, running, key } ou null (sem tempo).
function readClocks(){
  if (!lastRendered || lastRendered.ctx.review) return null;
  const src = localState;
  if (!src || !src.clocks) return null;
  const filled = filledCount(src.cells);
  const key = [filled, src.currentPlayer, src.clocks.X, src.clocks.O, !!src.gameOver].join('|');
  if (!turnClock || turnClock.key !== key) turnClock = { key, startedAt: performance.now() };
  // O relógio só começa a correr depois da primeira jogada.
  const live = !src.gameOver && filled > 0;
  const view = { X: src.clocks.X, O: src.clocks.O, running: live ? src.currentPlayer : null, key };
  if (view.running) view[view.running] -= performance.now() - turnClock.startedAt;
  return view;
}

function renderClocks(){
  const view = readClocks();
  ['X', 'O'].forEach((role) => {
    const el = document.getElementById('clock' + role);
    el.classList.toggle('show', !!view);
    if (!view) return;
    el.textContent = formatClock(view[role]);
    el.classList.toggle('running', view.running === role);
    el.classList.toggle('low', view[role] < CLOCK_LOW_MS);
  });
  return view;
}

function tickClocks(){
  if (!screens.game.classList.contains('show')) return;
  const view = renderClocks();
  if (!view || !view.running) return;
  if (view[view.running] <= 0) localTimeout();
}

function endByTime(state){
  state.clocks[state.currentPlayer] = 0;
  state.gameOver = true;
  state.endReason = 'tempo';
}
