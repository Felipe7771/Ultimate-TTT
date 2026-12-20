/*
 * Desenha a tela inteira a partir de um estado e de um contexto (renderGame).
 * Depende de: quase tudo (é chamada em tempo de execução).
 */

// ---------------------------------------------------------------------
// Renderização (local, Bigold e revisão)
// ---------------------------------------------------------------------
const SERIES_TROPHY = '<svg class="trophy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';

// ---------------------------------------------------------------------
// Tabuleiro persistente
// ---------------------------------------------------------------------
let boardNoAnimPending = false;
const boardQuads = []; // boardQuads[q] = { el, cells: [9 casas], overlay: chave da marca atual do quadrante }

function ensureBoardDom(){
  if (boardQuads.length === NUM_Q && boardQuads[0].el.parentNode === boardEl) return;
  boardEl.textContent = '';
  boardQuads.length = 0;
  boardEl._gridSalt = null;
  for (let q = 0; q < NUM_Q; q++){
    const qEl = document.createElement('div');
    qEl.className = 'quadrant';
    const cells = [];
    for (let c = 0; c < 9; c++){
      const cellEl = document.createElement('div');
      cellEl.className = 'cell';
      cellEl.dataset.num = c + 1;
      cellEl._q = q; cellEl._c = c; cellEl._play = false;
      qEl.appendChild(cellEl);
      cells.push(cellEl);
    }
    boardEl.appendChild(qEl);
    boardQuads.push({ el: qEl, cells, overlay: null });
  }
}

// Esvazia o tabuleiro de vez (fim da partida / volta ao menu): nada do jogo anterior fica no DOM.
function disposeBoardDom(){
  boardQuads.length = 0;
  boardEl.textContent = '';
  boardEl._gridSalt = null;
}

// Um só ouvinte de clique para as 81 casas (antes eram até 81 ouvintes novos a cada desenho).
boardEl.addEventListener('click', (e) => {
  const cellEl = e.target.closest ? e.target.closest('.cell') : null;
  if (!cellEl || !cellEl._play || !lastRendered) return;
  lastRendered.ctx.onCellClick(cellEl._q, cellEl._c);
});

// Selo de avaliação da casa. label null = sem selo. Devolve true se criou um selo novo.
// Mesmo selo na mesma casa não é recriado (a animação de entrada toca uma vez só).
function syncMoveBadge(cellEl, evalKey, label, animate){
  const info = label ? MOVE_EVAL_INFO[label] : null;
  const cur = cellEl._badge || null;
  if (!info){
    if (cur){ cur.remove(); cellEl._badge = null; }
    return false;
  }
  const key = label + '|' + pencilSalt + '|' + currentLang;
  if (cur && cur.dataset.k === key) return false;
  if (cur) cur.remove();
  const badge = document.createElement('span');
  badge.className = 'move-badge ' + info.className + (animate ? ' ' + info.animClass : '');
  badge.dataset.k = key;
  fillBadge(badge, info);
  badge.style.borderRadius = pencilBlob(evalKey);
  badge.title = t(info.labelKey);
  cellEl.appendChild(badge);
  cellEl._badge = badge;
  return true;
}

function renderGame(state, ctx){
  lastRendered = { state, ctx };
  document.getElementById('evalBar').style.display = (ctx.review || (!ctx.chaos && showBar)) ? '' : 'none';
  document.getElementById('evalSwitches').style.display = (!ctx.review && !ctx.chaos) ? 'flex' : 'none';
  document.getElementById('swEval').checked = showEval;
  document.getElementById('swBar').checked = showBar;
  const iCanPlayGlobally = ctx.canPlay(state);

  // Placar
  scoreXEl.textContent = state.scores.X;
  scoreOEl.textContent = state.scores.O;
  labelXEl.textContent = ctx.names.X;
  labelOEl.textContent = ctx.names.O;
  pencilRefreshScoreMarks();
  scoreCardX.classList.toggle('active-x', !state.gameOver && state.currentPlayer === 'X');
  scoreCardO.classList.toggle('active-o', !state.gameOver && state.currentPlayer === 'O');

  renderClocks();

  // Barra "Melhor de 3"
  if (ctx.series && ctx.series.enabled){
    seriesInfoBar.style.display = 'block';
    const sw = ctx.series.winner;
    const roundText = sw
      ? t('series.won', { name: escapeHtml(sw === 'X' ? ctx.names.X : ctx.names.O) })
      : t('series.round', { n: ctx.series.gameNumber });
    const side = (r) => '<div class="series-side ' + r.toLowerCase() + '"><span class="series-name">' +
      escapeHtml(ctx.names[r]) + '</span><span class="series-wins"><b>' + ctx.series.score[r] + '</b>' + SERIES_TROPHY + '</span></div>';
    seriesInfoBar.innerHTML = '<div class="series-round">' + roundText + '</div><div class="series-split">' + side('X') + side('O') + '</div>';
  } else {
    seriesInfoBar.style.display = 'none';
  }

  // Botão de reiniciar / nova partida / nova série
  if (ctx.review){
    resetBtn.style.display = 'none';
  } else if (ctx.series && ctx.series.enabled && !ctx.series.winner){
    resetBtn.style.display = 'none';
  } else {
    resetBtn.style.display = 'inline-block';
    if (ctx.mode === 'local'){
      resetBtn.textContent = ctx.bot ? t('btn.newGame')
        : (ctx.series && ctx.series.winner) ? t('btn.newSeries') : t('btn.restart');
      resetBtn.disabled = false;
    }
  }

  // Linha de status
  statusLine.classList.remove('my-turn');
  if (ctx.review){
    statusLine.innerHTML = reviewStatusText(state, ctx);
  } else if (state.gameOver){
    statusLine.innerHTML = '';
  } else {
    const target = state.activeQuadrant === null
      ? t('status.anyQuadrant')
      : t('status.inQuadrant', { q: quadrantName(state.activeQuadrant) });
    if (ctx.bot){
      statusLine.innerHTML = '';
      if (!ctx.bot.intro){
        statusLine.innerHTML = state.currentPlayer === ctx.bot.human
          ? t('status.yourTurn', { p: ctx.bot.human, target })
          : t('status.botThinking');
      }
    } else {
      statusLine.innerHTML = t('status.turnOf', { p: state.currentPlayer, target });
    }
  }

  if (!ctx.review && !state.gameOver && state.clocks && state.cells.every((v) => v === null)){
    statusLine.innerHTML += t('status.clockStart');
  }

  // Painel do Modo Caos
  const chaosOn = !!ctx.chaos;
  chaosCol.style.display = chaosOn ? 'flex' : 'none';
  let actorRole = null;
  if (chaosOn){
    actorRole = state.currentPlayer;
    const ch = state.impostorCharges;
    const dots = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, IMPOSTOR_CHARGES_START - n));
    impostorChargesEl.innerHTML =
      '<span class="ic-x"><strong>X</strong> ' + dots(ch.X) + '</span>' +
      '<span class="ic-o"><strong>O</strong> ' + dots(ch.O) + '</span>';
    const myCharges = actorRole ? ch[actorRole] : 0;
    const canArm = !!actorRole && !state.gameOver && iCanPlayGlobally && myCharges > 0;
    if (!canArm) impostorArmed = false;
    btnImpostor.disabled = !canArm;
    btnImpostor.classList.toggle('armed', impostorArmed);
    btnImpostor.textContent = impostorArmed
      ? t('chaos.armed')
      : t('chaos.arm', { n: myCharges });
    if (impostorArmed && !state.gameOver){
      statusLine.innerHTML += t('chaos.armedHint');
    }
  } else {
    impostorArmed = false;
  }
  const hintImpostor = chaosOn && impostorArmed && !!actorRole;
  const wouldImpostorWin = (q, c) => {
    if (state.quadrantStatus[q] !== null) return false;
    const cells = quadrantCells(state, q);
    cells[c] = actorRole;
    return !findWinLine(cells) && !!checkImpostorWin(cells, c, actorRole);
  };

  // Tabuleiro: os 9 quadrantes e as 81 casas são criados uma vez e reaproveitados; a cada desenho só muda o que mudou
  // (classes, símbolo da casa, selo, linha de quadrante vencido). Nada de recriar 400+ elementos a cada lance.
  ensureBoardDom();
  // Os elementos agora são reaproveitados, então as transições de cor do CSS passariam a animar a cada lance
  // (repintura em todos os quadros por ~0,2 s). Desligadas só durante a atualização; o hover continua suave.
  boardEl.classList.add('no-anim');
  if (!boardNoAnimPending){
    boardNoAnimPending = true;
    requestAnimationFrame(() => requestAnimationFrame(() => { boardEl.classList.remove('no-anim'); boardNoAnimPending = false; }));
  }
  const penKey = pencilSalt + '|' + pencilIconStyle() + '|' + currentLang;
  for (let q = 0; q < NUM_Q; q++){
    const bq = boardQuads[q], qEl = bq.el;
    const status = state.quadrantStatus[q];
    const winType = state.quadrantWinType[q];
    const quadrantOpen = !state.gameOver && isQuadrantPlayable(state, q);
    const playableHere = quadrantOpen && iCanPlayGlobally;

    let qCls = 'quadrant';
    if (status === 'X') qCls += ' locked-x';
    else if (status === 'O') qCls += ' locked-o';
    else if (status === 'draw') qCls += ' locked-draw';
    if (quadrantOpen) qCls += ' eligible ' + (state.currentPlayer === 'X' ? 'turn-x' : 'turn-o');
    if ((status === 'X' || status === 'O') && winType === 'impostor') qCls += ' impostor-won';
    if (qEl.className !== qCls) qEl.className = qCls;

    for (let c = 0; c < 9; c++){
      const cellEl = bq.cells[c];
      const value = getCell(state, q, c);
      const evalKey = q * 9 + c;
      let cls = 'cell';
      if (value) cls += ' filled ' + value.toLowerCase();
      if (!playableHere && !value) cls += ' locked-turn';
      if (playableHere && !value && hintImpostor && wouldImpostorWin(q, c)) cls += ' impostor-hit';
      if (ctx.review && ctx.review.step > 0 && review.moves[ctx.review.step - 1] === evalKey) cls += ' review-last';
      if (!ctx.review && ctx.lastMove === evalKey && value) cls += ' last-move';
      if (cellEl.className !== cls) cellEl.className = cls;
      cellEl._play = playableHere && !value; // quem trata o clique é boardEl (um só ouvinte para as 81 casas)
      if (c === 6){
        const nm = quadrantName(q);
        if (cellEl.dataset.quad !== nm) cellEl.dataset.quad = nm;
      }

      // Símbolo: só refaz quando a casa muda de dono ou o desenho (partida/estilo de ícones) muda.
      const symKey = value ? value + '|' + penKey : '';
      if (cellEl._sym !== symKey){
        if (cellEl._symEl){ cellEl._symEl.remove(); cellEl._symEl = null; }
        if (value){
          cellEl._symEl = pencilSymbol(value, evalKey);
          cellEl.insertBefore(cellEl._symEl, cellEl.firstChild);
          cellEl.setAttribute('aria-label', value);
        } else cellEl.removeAttribute('aria-label');
        cellEl._sym = symKey;
      }

      // Selo de avaliação (só na casa do último lance avaliado).
      let badgeLabel = null;
      if (!chaosOn && (ctx.review || showEval) && lastMoveEval && lastMoveEval.index === evalKey && MOVE_EVAL_INFO[lastMoveEval.label]){
        badgeLabel = lastMoveEval.label;
      }
      if (syncMoveBadge(cellEl, evalKey, badgeLabel, !!(lastMoveEval && lastMoveEval.justSet)) && lastMoveEval) lastMoveEval.justSet = false;
    }

    // Marcas do quadrante (linha de vitória, impostor, empate, ×2): só refeitas quando algo delas muda.
    const ovKey = status + '|' + winType + '|' + state.quadrantWinLine[q] + '|' + (status === null && state.quadrantDoubled[q]) + '|' + penKey;
    if (bq.overlay !== ovKey){
      while (qEl.children.length > 9) qEl.removeChild(qEl.lastChild);
      if ((status === 'X' || status === 'O') && winType === 'maltese'){
        // Cruz de Malta: 2 linhas — horizontal 4–6 e vertical 2–8.
        const color = status === 'X' ? 'var(--x-color)' : 'var(--o-color)';
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'win-line-svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('preserveAspectRatio', 'none');
        [[16.6, 50, 83.3, 50], [50, 16.6, 50, 83.3]].forEach(([x1, y1, x2, y2], k) => {
          pencilWinLine(svg, { x1, y1, x2, y2 }, color, 'q' + q + 'm' + k);
        });
        qEl.appendChild(svg);
      } else if ((status === 'X' || status === 'O') && winType === 'impostor'){
        // Sem linha: o quadrante fica travado na cor de quem o tomou (classe impostor-won, acima).
        const mark = document.createElement('div');
        mark.className = 'impostor-mark ' + status.toLowerCase();
        mark.appendChild(pencilSymbol(status, 'imp' + q));
        qEl.appendChild(mark);
      } else if ((status === 'X' || status === 'O') && state.quadrantWinLine[q]){
        const coords = LINE_COORDS[state.quadrantWinLine[q]];
        const color = status === 'X' ? 'var(--x-color)' : 'var(--o-color)';
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'win-line-svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('preserveAspectRatio', 'none');
        pencilWinLine(svg, coords, color, 'q' + q + 'l' + state.quadrantWinLine[q]);
        qEl.appendChild(svg);
      } else if (status === 'draw'){
        const badge = document.createElement('div');
        badge.className = 'draw-badge';
        badge.textContent = t('board.draw');
        qEl.appendChild(badge);
      } else if (status === null && state.quadrantDoubled[q]){
        const watermark = document.createElement('div');
        watermark.className = 'x2-watermark';
        watermark.textContent = '×2';
        qEl.appendChild(watermark);
      }
      bq.overlay = ovKey;
    }
  }
  // Grade grande (#): sorteada por partida, só refeita quando o número da partida muda.
  if (boardEl._gridSalt !== pencilSalt){
    Array.from(boardEl.querySelectorAll(':scope > .grid-line')).forEach((el) => el.remove());
    pencilGridLines(boardEl);
    boardEl._gridSalt = pencilSalt;
  }

  // Flash da tática: uma vez por quadrante. Tabuleiro vazio zera o controle;
  // no primeiro render (entrada tardia, espectador) só semeia, sem disparar.
  const seeding = chaosFlashSeen === null;
  if (seeding || state.cells.every((v) => v === null)) chaosFlashSeen = new Set();
  for (let q = 0; q < NUM_Q; q++){
    const t = state.quadrantWinType[q];
    const st = state.quadrantStatus[q];
    if (!t || (st !== 'X' && st !== 'O') || chaosFlashSeen.has(q)) continue;
    chaosFlashSeen.add(q);
    if (!seeding) flashTactic(t, st);
  }

  // Fim de jogo — overlay sobre o tabuleiro
  const revealed = ctx.endgameRevealed !== false;
  if (state.gameOver && revealed){
    endgameEl.classList.add('show');
    const history = reviewableMoves(ctx.reviewMoves, state);
    const reviewBtn = document.getElementById('btnReview');
    reviewBtn.style.display = history ? 'inline-block' : 'none';
    reviewBtn.onclick = history ? () => openReview(history, state, ctx) : null;
    // Placar de selos: só onde há revisão (sem Caos e sem Melhor de 3); calculado em segundo plano.
    if (history){
      const job = judgeEnsure(history);
      job.ctx = { bot: ctx.bot || null };
      paintEndBadges(job);
    } else clearEndBadges();
    egLabelX.textContent = ctx.names.X;
    egLabelO.textContent = ctx.names.O;
    egValueX.textContent = state.scores.X;
    egValueO.textContent = state.scores.O;

    // Mini-mapa: cada quadrante pintado inteiro na cor de quem o venceu
    // (cinza para empate, neutro para quem ficou em aberto) — ajuda a
    // enxergar de relance como o tabuleiro terminou.
    endgameMiniMap.innerHTML = '';
    for (let q = 0; q < NUM_Q; q++){
      const cell = document.createElement('div');
      cell.className = 'mini-cell';
      const st = state.quadrantStatus[q];
      if (st === 'X') cell.classList.add('mini-x');
      else if (st === 'O') cell.classList.add('mini-o');
      else if (st === 'draw') cell.classList.add('mini-draw');
      else cell.classList.add('mini-open');
      endgameMiniMap.appendChild(cell);
    }

    if (state.endReason === 'afogamento'){
      endgameTag.style.display = 'block';

      const opponent = state.sdLeader === 'X' ? 'O' : 'X';
      const iAmTheLoser = !!ctx.bot && ctx.bot.human === opponent;
      endgameTag.textContent = iAmTheLoser ? t('end.afogLose') : t('end.afogWin');
      endgameTag.classList.toggle('is-defeat', iAmTheLoser);

      const openQuadrants = state.quadrantStatus.filter((s) => s === null).length;
      const opponentMax = state.scores[opponent] + 2 * openQuadrants;
      const opponentName = ctx.bot
        ? (opponent === ctx.bot.human ? t('end.you') : 'Bigold')
        : (opponent === 'X' ? ctx.names.X : ctx.names.O);
      endgameAfogamentoExplain.style.display = 'block';
      endgameAfogamentoExplain.textContent = openQuadrants === 1
        ? t('end.afogOne', { name: opponentName, max: opponentMax })
        : t('end.afogMany', { n: openQuadrants, name: opponentName, max: opponentMax });
    } else {
      endgameTag.style.display = 'none';
      endgameAfogamentoExplain.style.display = 'none';
    }

    const winner = matchOutcome(state);
    const whoName = (r) => (ctx.series && ctx.series.enabled) ? ctx.names[r] : t('player.named', { r });
    const byTime = state.endReason === 'tempo' && !!state.clocks;
    endgameEl.querySelector('.endgame-card').classList.toggle('by-time', byTime);
    if (byTime){
      const loser = winner === 'X' ? 'O' : 'X';
      const iLost = false;
      const who = whoName;
      const tag = document.getElementById('timeoutTag');
      tag.textContent = iLost ? t('end.timeLose') : t('end.timeWin');
      tag.classList.toggle('is-defeat', iLost);
      document.getElementById('timeoutTitle').textContent = t('end.winsMatch', { name: who(winner) });
      document.getElementById('timeoutReason').textContent = t('end.timeReason', { name: who(loser) });
      ['X', 'O'].forEach((r) => {
        document.getElementById('timeoutName' + r).textContent = ctx.names[r];
        document.getElementById('timeoutTime' + r).textContent = formatClock(state.clocks[r]);
        document.getElementById('timeoutBox' + r).classList.toggle('flagged', r === loser);
      });
      document.getElementById('timeoutPoints').textContent =
        t('end.quadrants', { x: state.scores.X, o: state.scores.O });
    }
    if (ctx.bot && winner){
      endgameTitle.textContent = winner === ctx.bot.human ? t('end.youWon') : t('end.botWon');
    } else if (winner === 'X'){
      endgameTitle.textContent = t('end.winsMatch', { name: whoName('X') });
    } else if (winner === 'O'){
      endgameTitle.textContent = t('end.winsMatch', { name: whoName('O') });
    } else {
      endgameTitle.textContent = t('end.draw');
    }

    if (ctx.series && ctx.series.enabled){
      if (ctx.series.winner){
        const champName = ctx.series.winner === 'X' ? ctx.names.X : ctx.names.O;
        endgameSeriesNote.style.display = 'block';
        endgameSeriesNote.textContent = t('series.champ', { name: champName, x: ctx.series.score.X, o: ctx.series.score.O });
      } else if (ctx.seriesStatusText){
        endgameSeriesNote.style.display = 'block';
        endgameSeriesNote.textContent = ctx.seriesStatusText;
      } else {
        endgameSeriesNote.style.display = 'none';
      }
    } else {
      endgameSeriesNote.style.display = 'none';
    }

  } else {
    endgameEl.classList.remove('show');
  }
}
