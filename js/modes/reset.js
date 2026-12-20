/*
 * Descarte total da partida: quando um jogo termina (recomeça, próximo jogo da série ou volta ao menu), TUDO do jogo
 * anterior é jogado fora — posição, lances, notas, revisão, selos do fim de jogo, marcações, relógio, timers, fila e
 * Worker do avaliador (com a memória dele) e os elementos do tabuleiro. A partida seguinte começa do zero e não carrega
 * nada da anterior. Só o placar da série (localSeries) sobrevive, e só entre os jogos da mesma série (keepSeries).
 * Depende de: quase tudo (variáveis e funções são lidas em tempo de execução).
 */
function discardGame(opts){
  const keepSeries = !!(opts && opts.keepSeries);

  // Timers e trabalho em andamento
  stopBot();                 // timer e busca do Bigold; botGame = null
  exitReview();              // revisão aberta (cartões, avisos, marcações automáticas)
  judgeJob = null;           // julgamento do fim de jogo (selos)
  evalReset();               // fila, busca em andamento e o próprio Worker do avaliador
  if (localRevealTimer){ clearTimeout(localRevealTimer); localRevealTimer = null; }
  if (localCountdownTimer){ clearTimeout(localCountdownTimer); localCountdownTimer = null; }
  stopClockTimer();
  if (bannerTimeout){ clearTimeout(bannerTimeout); bannerTimeout = null; }
  document.getElementById('topBanner').classList.remove('show');

  // Dados do jogo
  localState = null;
  localMoves = [];
  localSDNotified = false;
  localSeriesStatusText = null;
  localEndgameRevealed = true;
  if (!keepSeries) localSeries = null;
  lastRendered = null;
  lastMoveEval = null;
  lastMoveEvalCellsCount = 0;
  lastEvalRecord = null;
  lastBarInfo = null;
  liveBaseCache = {};
  evalBarToken++;
  impostorArmed = false;
  chaosFlashSeen = null;
  turnClock = null;
  quadrantProfileCache.clear();

  // Marcações
  autoMarks = null;
  marks.rings = [];
  marks.arrows = [];
  markDrag = null;
  drawMarks();

  // Tela
  disposeBoardDom();
  endgameEl.classList.remove('show');
  endgameMiniMap.textContent = '';
  clearEndBadges();
  document.getElementById('btnReview').onclick = null;
  statusLine.textContent = '';
  seriesInfoBar.textContent = '';
  setEvalBar({ v: 0, over: false, decided: 0 });
  document.getElementById('versus').classList.remove('show');
}
