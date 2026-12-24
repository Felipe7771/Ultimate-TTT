/*
 * Revisão da partida — refaz o jogo a partir da lista de casas jogadas, recalcula selos e
 * explicações, e liga os botões e as setas do teclado.
 * Depende de: rules.js, evaluator.js, elements.js, ui/marks.js (em tempo de execução)
 */

// ---------------------------------------------------------------------
// Revisão da partida — refaz o jogo a partir da lista de casas jogadas
// (q*9+c) com o próprio applyMove. Os selos são recalculados na hora (o
// avaliador é determinístico). Tempos são ignorados. Só partidas sem
// Melhor de 3 e sem Modo Caos.
// ---------------------------------------------------------------------
let review = null; // { moves, names, byTime, step, states, evals }

function reviewableMoves(moves, state){
  // Lista incompleta não serve.
  return (moves && moves.length > 0 && moves.length === filledCount(state.cells)) ? moves.slice() : null;
}

// ---------------------------------------------------------------------
// Julgamento da partida inteira: refaz os estados e dá a nota (selo) de cada lance. Roda em segundo plano
// quando a partida termina (para o placar de selos do fim de jogo) e a revisão aproveita o mesmo trabalho.
// ---------------------------------------------------------------------
let judgeJob = null; // { sig, moves, states, evals, step, done, ctx }

function judgeBuild(moves){
  const states = [emptyGameState(0)];
  moves.forEach((idx) => {
    const next = cloneGameState(states[states.length - 1]);
    applyMove(next, Math.floor(idx / 9), idx % 9, next.currentPlayer);
    states.push(next);
  });
  return { sig: moves.join(','), moves, states, evals: [], step: 1, done: false, ctx: null };
}

// Nota do lance "step" (1 = primeiro lance). Precisa da nota do lance anterior (Engano depende do erro do adversário).
function judgeEval(box, step){
  if (!box.evals[step]){
    const before = box.states[step - 1];
    const idx = box.moves[step - 1];
    const q = Math.floor(idx / 9), c = idx % 9;
    const prev = step > 1 ? judgeEval(box, step - 1) : null;
    const base = prev && prev.dbg ? { label: prev.dbg.baseLabel || prev.label, loss: prev.dbg.loss || 0 } : null;
    const dbg = {};
    let label = null;
    try {
      label = evaluateMove(before, box.states[step], q, c, before.currentPlayer, dbg, { opponentMistake: isOpponentMistake(base) });
    } catch (err){
      console.error('Falha na avaliação da jogada:', err);
    }
    box.evals[step] = { q, c, player: before.currentPlayer, label, dbg };
  }
  return box.evals[step];
}

// Nota do lance "step" calculada pelo avaliador (fora da página). keepPre: traz também a busca que a explicação
// usa (só a revisão precisa). tag/prio: etiqueta e prioridade na fila do avaliador.
async function judgeEvalAsync(box, step, keepPre, tag, prio){
  const have = box.evals[step];
  if (have && (!keepPre || have.dbg.pre || have.explained)) return have;
  const before = box.states[step - 1];
  const idx = box.moves[step - 1];
  const q = Math.floor(idx / 9), c = idx % 9;
  const prev = step > 1 ? await judgeEvalAsync(box, step - 1, false, tag, prio) : null;
  const base = prev && prev.dbg ? { label: prev.dbg.baseLabel || prev.label, loss: prev.dbg.loss || 0 } : null;
  let label = null, dbg = {};
  try {
    const r = await evalRun('move', {
      before, after: box.states[step], q, c, player: before.currentPlayer,
      opts: { opponentMistake: isOpponentMistake(base) }, keepPre: !!keepPre
    }, prio, tag);
    label = r.label;
    dbg = r.dbg;
  } catch (err){
    console.error('Falha na avaliação da jogada:', err);
  }
  box.evals[step] = { q, c, player: before.currentPlayer, label, dbg };
  return box.evals[step];
}

// Para o julgamento em segundo plano (nova partida, volta ao menu ou revisão aberta).
function judgeCancel(){
  judgeJob = null;
  evalCancelTag('judge');
}

// Cria (ou reaproveita) o julgamento da partida e calcula em segundo plano (no avaliador, sem travar a página).
function judgeEnsure(moves){
  const sig = moves.join(',');
  if (judgeJob && judgeJob.sig === sig) return judgeJob;
  evalCancelTag('judge');
  const job = judgeBuild(moves);
  judgeJob = job;
  setTimeout(async () => { // deixa o fim de jogo aparecer antes
    try {
      for (; job.step <= job.moves.length; job.step++){
        if (judgeJob !== job) return; // outra partida começou
        await judgeEvalAsync(job, job.step, false, 'judge', 2);
      }
    } catch (err){
      console.error('Falha no julgamento da partida:', err);
      return;
    }
    if (judgeJob !== job) return;
    job.done = true;
    if (typeof paintEndBadges === 'function') paintEndBadges(job);
  }, 400);
  return job;
}

function startReview(data){
  if (data.salt !== undefined) pencilUseSalt(data.salt);
  const sig = data.moves.join(',');
  const job = (judgeJob && judgeJob.sig === sig) ? judgeJob : judgeBuild(data.moves);
  judgeCancel(); // a revisão calcula tudo por conta própria (com as explicações)
  const states = job.states;
  review = {
    moves: data.moves, names: data.names, byTime: data.byTime, step: 0, states, evals: job.evals,
    bars: [{ v: 0, over: false, decided: 0 }],   // barra de vantagem de cada posição (0 = início)
    loading: true, showBest: false
  };
  lastRendered = null;
  lastBarInfo = null;
  chaosFlashSeen = null;
  impostorArmed = false;
  resetBtn.style.display = 'none';
  document.getElementById('reviewNav').style.display = 'flex';
  leaveBtn.style.display = 'inline-block';
  leaveBtn.textContent = t('btn.backToMenu');
  document.getElementById('topBanner').classList.remove('show'); // aviso da partida já não vale
  screens.game.classList.add('reviewing'); // layout próprio da revisão no celular (css/mobile.css)
  showScreen('game');
  renderReview();          // mostra o início da partida, desfocado
  startReviewLoading();    // e calcula a revisão inteira antes de liberar a navegação
}

function setReviewLoading(on, pct){
  document.getElementById('reviewLoading').hidden = !on;
  if (!on) return;
  document.getElementById('rlPct').textContent = pct + '%';
  document.getElementById('rlFill').style.width = pct + '%';
}

// Calcula nota, explicação e barra de todos os lances, um de cada vez no avaliador (a página não trava).
function startReviewLoading(){
  const current = review, total = current.moves.length;
  setReviewLoading(true, 0);
  setTimeout(async () => { // deixa o desfoque aparecer antes do primeiro cálculo
    try {
      for (let step = 1; step <= total; step++){
        if (review !== current) return; // saiu da revisão
        await computeReviewStep(current, step);
        if (review !== current) return;
        setReviewLoading(true, Math.round(step / total * 100));
      }
    } catch (err){
      console.error('Falha ao calcular a revisão:', err);
    }
    if (review !== current) return;
    current.loading = false;
    setReviewLoading(false);
    renderReview();
  }, 60);
}

async function computeReviewStep(box, step){
  const prev = box.evals[step];
  const ev = await judgeEvalAsync(box, step, !(prev && prev.explained), 'review', 3);
  if (box !== review) return;
  box.bars[step] = await evalRun('bar', { state: box.states[step] }, 3, 'review');
  if (box !== review || ev.explained) return; // revisão repetida da mesma partida: explicação já pronta
  if (ev.label){
    try {
      ev.expl = explainMove(box.states[step - 1], ev.q, ev.c, ev.player, ev.label, ev.dbg.pre);
    } catch (err){
      console.error('Falha ao explicar a jogada:', err);
    }
    if (ev.expl){
      // Com sequência de pontos, a descrição é a da sequência; sem ela, o PORQUÊ (reasons.js), que nunca vem vazio.
      // A vantagem em números fica por conta da barra.
      ev.desc = ev.expl.events > 0 ? ev.expl.text : [ev.expl.text, ev.expl.why].filter(Boolean).join(' ');
      if (!ev.desc) ev.desc = t('why.plain', { q: quadrantName(ev.q) });
    }
  }
  ev.explained = true;
  ev.dbg.pre = null; // libera a busca guardada
}

// Cartão do lance (selo, lances previstos, veredito, descrição) e seção do melhor lance.
function updateReviewCard(){
  const step = review.step, ev = step > 0 ? review.evals[step] : null;
  const card = document.getElementById('rnCard');
  updateBestCard(ev);
  if (!ev || !ev.label){ card.hidden = true; return; }
  const expl = ev.expl;
  card.hidden = false;
  card.className = 'rn-card v-' + ev.label;
  fillBadge(document.getElementById('rnBadge'), MOVE_EVAL_INFO[ev.label]);
  document.getElementById('rnBadge').style.borderRadius = pencilBlob('rn' + step);
  document.getElementById('rnSeq').textContent = expl ? expl.seq : '';
  document.getElementById('rnVerdict').textContent = t('verdict.' + ev.label, { move: moveName(ev.player, ev.q, ev.c) });
  document.getElementById('rnDesc').textContent = ev.desc || '';
}

// Seção do melhor lance: só existe quando há uma jogada melhor; o conteúdo aparece com o olho aberto.
function updateBestCard(ev){
  const card = document.getElementById('rnBestCard');
  const alt = ev && ev.label && ev.expl && ev.expl.alt && ev.expl.alt.path.length ? ev.expl.alt : null;
  card.hidden = !alt; // sem percurso para mostrar, nem o botão aparece
  if (!alt) return;
  const show = review.showBest;
  card.className = 'rn-card rn-bestcard v-' + ev.label;
  document.getElementById('btnBestMove').setAttribute('aria-pressed', String(show));
  document.getElementById('rnBestTitle').textContent = show ? t('best.title', { move: alt.move }) : t('best.hidden');
  document.getElementById('rnBestDetail').textContent = show ? alt.detail : '';
}

// Marcações automáticas: as do lance jogado ou, com o olho aberto, as da melhor jogada.
function applyReviewMarks(){
  autoMarks = null;
  const ev = review.step > 0 ? review.evals[review.step] : null;
  const expl = ev && ev.expl;
  if (expl){
    const ring = (q, c, p) => ({ i: q * 9 + c, color: p === 'X' ? 'red' : 'blue' });
    // O anel tracejado da melhor jogada fica sempre no mapa.
    const rings = expl.best ? [{ ...expl.best }] : [];
    let arrows = [], paints = [];
    if (review.showBest && expl.alt && expl.alt.path.length){
      // olho aberto: percurso do melhor lance no lugar das marcações do lance jogado
      expl.alt.path.forEach(([q, c, p]) => rings.push(ring(q, c, p)));
      arrows = expl.alt.arrows;
    } else {
      expl.path.forEach(([q, c, p]) => rings.push(ring(q, c, p)));
      arrows = expl.arrows.slice();
      if (expl.events === 0 && expl.whyMarks){ // sem sequência: desenha o motivo escrito
        expl.whyMarks.rings.forEach((r) => rings.push(r));
        expl.whyMarks.arrows.forEach((a) => arrows.push(a));
        paints = expl.whyMarks.paints;
      }
    }
    if (rings.length || arrows.length || paints.length) autoMarks = { rings, arrows, paints };
  }
  drawMarks();
}

function toggleBestMove(){
  if (!review || review.loading) return;
  const ev = review.step > 0 ? review.evals[review.step] : null;
  if (!ev || !ev.expl || !ev.expl.alt) return;
  review.showBest = !review.showBest;
  updateReviewCard();
  applyReviewMarks();
}

function exitReview(){
  review = null;
  screens.game.classList.remove('reviewing');
  evalCancelTag('review');
  autoMarks = null;
  drawMarks();
  setReviewLoading(false);
  document.getElementById('rnCard').hidden = true;
  document.getElementById('rnBestCard').hidden = true;
  document.getElementById('reviewNote').style.display = 'none';
  document.getElementById('reviewNav').style.display = 'none';
}

// Avalia (uma vez só) o lance de número "step" (1 = primeiro).
function reviewEval(step){ return judgeEval(review, step); }

function reviewCtx(){
  return {
    mode: 'local',
    review: { step: review.step, total: review.moves.length, byTime: review.byTime },
    names: review.names,
    canPlay: () => false,
    onCellClick: () => {},
    chaos: false,
    series: { enabled: false },
    endgameRevealed: false
  };
}

function renderReview(){
  const step = review.step;
  clearMarks();
  review.showBest = false;
  const ev = step > 0 ? review.evals[step] : null;
  lastMoveEval = (ev && ev.label) ? { index: review.moves[step - 1], label: ev.label, justSet: true } : null;
  renderGame(review.states[step], reviewCtx());
  if (step === 0) resetEvalBar(); else if (review.bars[step]) setEvalBar(review.bars[step]);
  document.getElementById('btnReviewBack').disabled = review.loading || step === 0;
  document.getElementById('btnReviewNext').disabled = review.loading || step === review.moves.length;
  document.getElementById('reviewNote').style.display = 'block';
  updateReviewCard();
  applyReviewMarks();
  const cards = [document.getElementById('rnCard'), document.getElementById('rnBestCard')];
  cards.forEach((card) => card.classList.remove('rn-enter'));
  void cards[0].offsetWidth; // reinicia a animação de entrada
  cards.forEach((card) => card.classList.add('rn-enter'));
}

function reviewGo(delta){
  if (!review || review.loading) return;
  const step = Math.min(review.moves.length, Math.max(0, review.step + delta));
  if (step === review.step) return;
  review.step = step;
  renderReview();
}

function reviewStatusText(state, ctx){
  const { step, total, byTime } = ctx.review;
  if (step === 0) return t('review.start', { n: total });
  const mover = review.states[step - 1].currentPlayer;
  const idx = review.moves[step - 1];
  let text = t('review.move', { step, total, move: moveName(mover, Math.floor(idx / 9), idx % 9), name: escapeHtml(ctx.names[mover]) });
  if (step === total){
    text += byTime ? t('review.endTime')
      : (state.endReason === 'afogamento' ? t('review.endAfog') : t('review.end'));
  }
  return text;
}

function openReview(moves, state, ctx){
  const data = {
    moves,
    names: { X: ctx.names.X, O: ctx.names.O },
    byTime: state.endReason === 'tempo',
    salt: pencilSalt // a revisão mostra os mesmos desenhos da partida
  };
  stopBot();
  if (localRevealTimer){ clearTimeout(localRevealTimer); localRevealTimer = null; }
  leaveBtn.style.display = 'none';
  startReview(data);
}

document.getElementById('btnReviewBack').addEventListener('click', () => reviewGo(-1));
document.getElementById('btnReviewNext').addEventListener('click', () => reviewGo(1));
document.getElementById('btnBestMove').addEventListener('click', toggleBestMove);
document.addEventListener('keydown', (e) => {
  if (!review || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  reviewGo(e.key === 'ArrowLeft' ? -1 : 1);
});
