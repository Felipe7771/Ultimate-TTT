/*
 * Modo local: estado, início de partida, jogadas, Melhor de 3 (por pessoa, com troca de
 * símbolos a cada jogo) e fim por tempo.
 * Depende de: rules.js, evaluator.js, clock.js, review.js, render.js (em tempo de execução)
 */

// ---------------------------------------------------------------------
// Modo LOCAL
// ---------------------------------------------------------------------
let localState = null;
let localSeries = null; // { enabled, score:{X,O}, gameNumber, winner }
let localChaos = false;
let localTime = 0; // minutos por jogador (0 = sem tempo)
let localMoves = []; // casas jogadas (q*9+c), só para a revisão
let localSDNotified = false;
let localSeriesStatusText = null;
let localCountdownTimer = null;
let localEndgameRevealed = true;
let localRevealTimer = null;

function startLocalGame(seriesEnabled, chaosEnabled, timeControl, players, xPerson){
  stopBot();
  exitReview();
  judgeCancel();   // para o julgamento da partida anterior
  resetLiveEval(); // e descarta as notas/barra que ainda estavam na fila
  pencilNewSalt();
  localMoves = [];
  localChaos = !!chaosEnabled;
  localTime = timeControl || 0;
  turnClock = null;
  impostorArmed = false;
  chaosFlashSeen = null;
  if (localCountdownTimer){ clearTimeout(localCountdownTimer); localCountdownTimer = null; }
  if (localRevealTimer){ clearTimeout(localRevealTimer); localRevealTimer = null; }
  // A série conta por PESSOA (A/B), não por símbolo: X e O alternam a cada jogo.
  localSeries = {
    enabled: !!seriesEnabled, score: { A: 0, B: 0 }, gameNumber: 1, winner: null,
    players: players || { A: t('name.p1').toUpperCase(), B: t('name.p2').toUpperCase() }, xPerson: xPerson || 'A'
  };
  localState = emptyGameState(localTime);
  localSDNotified = false;
  localSeriesStatusText = null;
  localEndgameRevealed = true;
  lastMoveEval = null;
  lastMoveEvalCellsCount = 0;
  resetEvalBar();
  clearMarks();
  leaveBtn.style.display = 'inline-block';
  leaveBtn.textContent = t('btn.backToMenu');
  resetBtn.textContent = t('btn.restart');
  resetBtn.disabled = false;
  resetBtn.classList.remove('rematch-pending');
  resetBtn.onclick = () => {
    startLocalGame(localSeries.enabled, localChaos, localTime, localSeries.players, otherPerson(localSeries.xPerson));
  };
  showScreen('game');
  renderGame(localState, localCtx());
  playSound('entrance'); // abertura de jogo (local e Bigold)
}

// Aplica uma jogada no estado local (de uma pessoa ou do bot).
function playLocalMove(q, c){
      if (localState.gameOver) return;
      if (!isQuadrantPlayable(localState, q)) return;
      if (getCell(localState, q, c) !== null) return;
      const byBot = !!botGame && localState.currentPlayer === botGame.bot;
      // Desconta o turno antes de aplicar; se o tempo já acabou, a jogada não vale.
      const clockView = readClocks();
      if (clockView && clockView.running){
        if (clockView[clockView.running] <= 0){ localTimeout(); return; }
        localState.clocks[clockView.running] = clockView[clockView.running];
      }
      // A avaliação da jogada anterior (do outro jogador) some assim que
      // esta nova jogada acontece — só a mais recente fica visível. Contra o
      // bot, a minha nota fica até a minha próxima jogada.
      if (!byBot) lastMoveEval = null;
      const movingPlayer = localState.currentPlayer;
      const beforeSnap = cloneGameState(localState);
      const chaosOpts = { enabled: localChaos, impostorArmed: impostorArmed };
      impostorArmed = false;
      applyMove(localState, q, c, movingPlayer, chaosOpts);
      localMoves.push(q * 9 + c);
      // Som: ponto (algum quadrante passou a ser de X ou O; empate não conta) ou lance comum.
      const scoredPoint = localState.quadrantStatus.some((st, i) => (st === 'X' || st === 'O') && beforeSnap.quadrantStatus[i] === null);
      playSound(scoredPoint ? 'point' : 'move');
      // Avaliação de jogada fica desligada no Modo Caos (o avaliador não
      // conhece as táticas novas). Roda logo depois da jogada aparecer.
      if (!localChaos){
        if (!byBot && showEval) scheduleMoveEval(beforeSnap, cloneGameState(localState), q, c, movingPlayer);
        if (showBar) scheduleEvalBar(cloneGameState(localState));
      }

      if (localState.suddenDeath && !localSDNotified){
        showNotification(t('notif.sd.title'), t('notif.sd.body'));
        localSDNotified = true;
      }

      if (localState.gameOver){
        // Atrasa a exibição do overlay pra dar tempo de ver a última
        // jogada (linha de vitória etc.) antes do resumo aparecer.
        localEndgameRevealed = false;
        renderGame(localState, localCtx());
        localRevealTimer = setTimeout(() => {
          localEndgameRevealed = true;
          renderGame(localState, localCtx());
          playSound('end'); // fim de jogo: junto com o resumo, depois do som do último lance
        }, ENDGAME_REVEAL_DELAY_MS);
      } else {
        renderGame(localState, localCtx());
      }

      if (localState.gameOver && localSeries.enabled && !localSeries.winner){
        handleLocalSeriesProgress();
      }
      scheduleBotMove();
}

function otherPerson(p){ return p === 'A' ? 'B' : 'A'; }
function seriesNames(){
  if (!localSeries || !localSeries.enabled) return null;
  const xp = localSeries.xPerson;
  return { X: localSeries.players[xp], O: localSeries.players[otherPerson(xp)] };
}
// Visão da série por símbolo (o que a tela desenha); o placar real é por pessoa.
function seriesView(){
  if (!localSeries || !localSeries.enabled) return { enabled: false };
  const xp = localSeries.xPerson, op = otherPerson(xp);
  return {
    enabled: true,
    score: { X: localSeries.score[xp], O: localSeries.score[op] },
    gameNumber: localSeries.gameNumber,
    winner: localSeries.winner ? (localSeries.winner === xp ? 'X' : 'O') : null
  };
}

function localCtx(){
  const bot = botGame;
  return {
    mode: 'local',
    bot,
    lastMove: localMoves.length ? localMoves[localMoves.length - 1] : null,
    reviewMoves: (!localChaos && !(localSeries && localSeries.enabled)) ? localMoves : null,
    names: bot
      ? { [bot.human]: t('versus.you'), [bot.bot]: 'BIGOLD' }
      : (seriesNames() || { X: t('player.x'), O: t('player.o') }),
    canPlay: (state) => !bot || (!bot.intro && state.currentPlayer === bot.human),
    chaos: localChaos,
    series: seriesView(),
    seriesStatusText: localSeriesStatusText,
    endgameRevealed: localEndgameRevealed,
    onCellClick: (q, c) => {
      if (botGame && (botGame.intro || localState.currentPlayer !== botGame.human)) return;
      playLocalMove(q, c);
    }
  };
}

function localTimeout(){
  if (!localState || localState.gameOver) return;
  endByTime(localState);
  impostorArmed = false;
  localEndgameRevealed = true;
  renderGame(localState, localCtx());
  playSound('end'); // fim por tempo
  if (localSeries.enabled && !localSeries.winner) handleLocalSeriesProgress();
}

function handleLocalSeriesProgress(){
  const outcome = matchOutcome(localState);
  const isTie = outcome === null;

  if (!isTie){
    const winnerPerson = outcome === 'X' ? localSeries.xPerson : otherPerson(localSeries.xPerson);
    localSeries.score[winnerPerson] += 1;
    if (localSeries.score[winnerPerson] >= SERIES_TARGET_WINS){
      localSeries.winner = winnerPerson;
      renderGame(localState, localCtx());
      return;
    }
  }

  const labelKey = isTie ? 'series.tieIn' : 'series.nextIn';
  let secondsLeft = Math.round(NEXT_GAME_DELAY_MS / 1000);

  const tick = () => {
    if (secondsLeft <= 0){
      if (!isTie) localSeries.gameNumber += 1;
      // Os símbolos alternam a cada novo jogo da série.
      localSeries.xPerson = otherPerson(localSeries.xPerson);
      showNotification(t('notif.swap.title'), t('notif.swap.body', { name: escapeHtml(localSeries.players[localSeries.xPerson]) }));
      pencilNewSalt();
      resetLiveEval();
      localState = emptyGameState(localTime);
      localMoves = [];
      localSDNotified = false;
      localSeriesStatusText = null;
      lastMoveEval = null;
      lastMoveEvalCellsCount = 0;
      resetEvalBar();
      clearMarks();
      renderGame(localState, localCtx());
      playSound('entrance'); // abertura do próximo jogo da série
      return;
    }
    localSeriesStatusText = t(labelKey, { s: secondsLeft });
    renderGame(localState, localCtx());
    secondsLeft -= 1;
    localCountdownTimer = setTimeout(tick, 1000);
  };
  tick();
}
