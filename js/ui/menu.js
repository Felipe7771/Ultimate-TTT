/*
 * Menu: iniciar local, Melhor de 3 (tela de nomes) e Bigold; voltar ao menu.
 * Depende de: local.js, bot.js, screens.js
 */

// Volta ao menu (também é o "Voltar ao menu" do Bigold e da revisão).
function leaveToMenu(){
  stopBot();
  exitReview();
  judgeCancel();
  resetLiveEval();
  if (localRevealTimer){ clearTimeout(localRevealTimer); localRevealTimer = null; }
  if (localCountdownTimer){ clearTimeout(localCountdownTimer); localCountdownTimer = null; }
  lastMoveEval = null;
  lastMoveEvalCellsCount = 0;
  impostorArmed = false;
  chaosFlashSeen = null;
  turnClock = null;
  clearMarks();
  chaosCol.style.display = 'none';
  showScreen('menu');
}

// ---------------------------------------------------------------------
// Ligações do menu
// ---------------------------------------------------------------------
document.getElementById('btnLocal').addEventListener('click', () => {
  resetEvalToggles(true);
  const seriesEnabled = document.getElementById('seriesToggleLocal').checked;
  const chaosEnabled = document.getElementById('chaosToggleLocal').checked;
  const timeControl = Number(document.querySelector('input[name="timeLocal"]:checked').value);
  if (!seriesEnabled){
    startLocalGame(false, chaosEnabled, timeControl);
    return;
  }
  // Melhor de 3: pede os nomes antes de começar.
  pendingSeries = { chaos: chaosEnabled, time: timeControl };
  showScreen('names');
  document.getElementById('nameP1').focus();
});

let pendingSeries = null;
function beginSeries(){
  if (!pendingSeries) return;
  const p1 = document.getElementById('nameP1').value.trim().slice(0, 18) || t('name.p1');
  const p2 = document.getElementById('nameP2').value.trim().slice(0, 18) || t('name.p2');
  startLocalGame(true, pendingSeries.chaos, pendingSeries.time, { A: p1, B: p2 }, 'A');
}
document.getElementById('btnStartSeries').addEventListener('click', beginSeries);
document.getElementById('btnBackFromNames').addEventListener('click', () => showScreen('menu'));
document.getElementById('nameP1').addEventListener('keydown', (e) => {
  if (e.key === 'Enter'){ e.preventDefault(); document.getElementById('nameP2').focus(); }
});
document.getElementById('nameP2').addEventListener('keydown', (e) => {
  if (e.key === 'Enter'){ e.preventDefault(); beginSeries(); }
});

leaveBtn.addEventListener('click', () => { leaveToMenu(); });

document.getElementById('btnBot').addEventListener('click', () => {
  resetEvalToggles(false); // contra o Bigold, a barra começa desligada
  startBotGame();
});
