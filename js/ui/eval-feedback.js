/*
 * Feedback de avaliação: selos nas jogadas, barra de vantagem e os dois interruptores
 * (avaliação das jogadas / barra). Só no modo local e no Bigold, nunca no Caos.
 * Depende de: evaluator.js, elements.js, state.js
 */

// Agenda a avaliação pra DEPOIS de a jogada já estar na tela (a busca
// leva algumas centenas de ms). Enquanto roda, lastMoveEval tem label
// null (nenhum selo); se o adversário jogar antes de terminar, a entrada
// já foi descartada e o resultado é ignorado.
let lastEvalRecord = null; // só pro atalho de exportar posição (depuração)
let lastBarInfo = null;
// Nota-base ({ label, loss }) de cada lance da partida em andamento, para o Engano (depende do lance anterior do
// adversário, que pode ser do Bigold e por isso nunca foi avaliado na tela). Chave = lances jogados até ali.
let liveBaseCache = {};
// Nova partida (ou volta ao menu): descarta as notas guardadas e o que ainda estiver na fila do avaliador.
function resetLiveEval(){
  liveBaseCache = {};
  evalCancelTag('move');
  evalCancelTag('bar');
}
async function liveOpponentMistake(movesBefore){
  // movesBefore = lances já jogados ANTES do lance avaliado; o último deles é o do adversário.
  const n = movesBefore.length;
  if (n < 1 || typeof localMoves === 'undefined') return false;
  const key = movesBefore.join(',');
  if (!liveBaseCache[key]){
    let st = emptyGameState(0);
    for (let k = 0; k < n - 1; k++){ applyMove(st, Math.floor(movesBefore[k] / 9), movesBefore[k] % 9, st.currentPlayer); }
    const q = Math.floor(movesBefore[n - 1] / 9), c = movesBefore[n - 1] % 9;
    const r = await evalRun('move', { before: st, after: null, q, c, player: st.currentPlayer }, 1, 'move');
    liveBaseCache[key] = { label: r.dbg.baseLabel || r.label, loss: r.dbg.loss || 0 };
  }
  return isOpponentMistake(liveBaseCache[key]);
}

function scheduleMoveEval(beforeState, afterState, q, c, player){
  const entry = { index: q * 9 + c, label: null, justSet: true };
  lastMoveEval = entry;
  const movesBefore = (typeof localMoves !== 'undefined') ? localMoves.slice(0, -1) : [];
  evalCancelTag('move'); // a nota do lance anterior que ainda não saiu já não vale
  (async () => {
    let label = null;
    let dbg = {};
    try {
      const mistake = await liveOpponentMistake(movesBefore);
      if (lastMoveEval !== entry) return; // o adversário já jogou: não gasta busca à toa
      const r = await evalRun('move', { before: beforeState, after: afterState, q, c, player, opts: { opponentMistake: mistake } }, 1, 'move');
      label = r.label;
      dbg = r.dbg;
      liveBaseCache[movesBefore.concat([q * 9 + c]).join(',')] = { label: dbg.baseLabel || label, loss: dbg.loss || 0 };
    } catch (err){
      console.error('Falha na avaliação da jogada:', err);
    }
    lastEvalRecord = { before: exportSnapshot(beforeState), q: q, c: c, player: player, label: label, dbg: dbg };
    if (lastMoveEval !== entry || !label) return;
    entry.label = label;
    const info = MOVE_EVAL_INFO[label];
    const quadrantEl = boardEl.children[q];
    const cellEl = quadrantEl && quadrantEl.children[c];
    if (info && cellEl && !cellEl.querySelector('.move-badge')){
      const badge = document.createElement('span');
      badge.className = 'move-badge ' + info.className + ' ' + info.animClass;
      fillBadge(badge, info);
      badge.style.borderRadius = pencilBlob(q * 9 + c);
      badge.title = t(info.labelKey);
      cellEl.appendChild(badge);
      entry.justSet = false;
    }
  })();
}

// Barra de vantagem — local sem Caos, bot (opcional) e revisão. Mostra o valor da busca
// da posição atual (positivo = X na frente). Cálculo assíncrono: se outra
// jogada ou um reinício acontecer antes de terminar, o resultado é ignorado.
let evalBarToken = 0;
// Interruptores (só local e Bigold, nunca no Modo Caos): selos de avaliação
// das jogadas e barra de vantagem. Voltam ao padrão ao entrar pelo menu.
let showEval = true;
let showBar = true;
function resetEvalToggles(barOn){ showEval = true; showBar = !!barOn; }
function setEvalBar(info){
  lastBarInfo = info;
  const bar = document.getElementById('evalBar');
  const num = document.getElementById('evalNum');
  let pct;
  if (info.over) pct = info.v > 0 ? 100 : info.v < 0 ? 0 : 50;
  else if (info.decided) pct = info.decided > 0 ? 100 : 0;
  else pct = Math.min(98, Math.max(2, 100 / (1 + Math.exp(-0.8 * info.v))));
  bar.style.setProperty('--p', pct.toFixed(1) + '%');
  bar.dataset.edge = (pct <= 0 || pct >= 100) ? 'flat' : ''; // sem inclinação quando um lado já tem tudo
  // Com vitória forçada à vista (info.mate), o número vira "M3" e fica do lado de quem vence.
  const lead = info.mate ? (info.decided > 0 ? 'x' : 'o') : info.v > 0.05 ? 'x' : info.v < -0.05 ? 'o' : 'even';
  bar.dataset.lead = lead;
  const abs = Math.abs(info.v);
  const body = info.over ? String(Math.round(abs)) : abs.toFixed(1).replace('.', t('num.decimal'));
  if (info.mate){
    num.textContent = 'M' + info.mate;
    bar.title = t(info.mate === 1 ? 'bar.mate1' : 'bar.mate', { who: lead.toUpperCase(), n: info.mate });
    return;
  }
  num.textContent = lead === 'even' ? '0' + t('num.decimal') + '0' : (lead === 'x' ? '+' : '\u2212') + body;
  bar.title = lead === 'even' ? t('bar.even')
    : t('bar.lead', { who: lead.toUpperCase(), num: num.textContent });
}
function resetEvalBar(){
  evalBarToken++;
  evalCancelTag('bar');
  setEvalBar({ v: 0, over: false, decided: 0 });
}
function scheduleEvalBar(state){
  const token = ++evalBarToken;
  evalCancelTag('bar'); // só a posição mais recente interessa
  evalRun('bar', { state }, 1, 'bar').then((info) => {
    if (token === evalBarToken) setEvalBar(info);
  }).catch((err) => console.error('Falha ao calcular a barra de vantagem:', err));
}

document.getElementById('swEval').addEventListener('change', (e) => {
  showEval = e.target.checked;
  if (!showEval) lastMoveEval = null; // apaga o selo atual (e cancela o que ainda estiver calculando)
  if (lastRendered) renderGame(lastRendered.state, lastRendered.ctx);
});
document.getElementById('swBar').addEventListener('change', (e) => {
  showBar = e.target.checked;
  // Ao ligar, calcula a posição atual (enquanto desligada, a barra não era calculada).
  if (showBar && localState && lastRendered && !lastRendered.ctx.review && !lastRendered.ctx.chaos){
    scheduleEvalBar(cloneGameState(localState));
  }
  if (lastRendered) renderGame(lastRendered.state, lastRendered.ctx);
});
