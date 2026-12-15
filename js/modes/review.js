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

function startReview(data){
  if (data.salt !== undefined) pencilUseSalt(data.salt);
  const states = [emptyGameState(0)];
  data.moves.forEach((idx) => {
    const next = cloneGameState(states[states.length - 1]);
    applyMove(next, Math.floor(idx / 9), idx % 9, next.currentPlayer);
    states.push(next);
  });
  review = {
    moves: data.moves, names: data.names, byTime: data.byTime, step: 0, states, evals: [],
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

// Calcula nota, explicação e barra de todos os lances, um pouco por vez (a página não trava).
function startReviewLoading(){
  const current = review, total = current.moves.length;
  setReviewLoading(true, 0);
  let step = 1;
  const tick = () => {
    if (review !== current) return; // saiu da revisão
    const t0 = performance.now();
    while (step <= total && performance.now() - t0 < 40){ computeReviewStep(step); step++; }
    if (step <= total){
      setReviewLoading(true, Math.round((step - 1) / total * 100));
      setTimeout(tick, 0);
    } else {
      current.loading = false;
      setReviewLoading(false);
      renderReview();
    }
  };
  setTimeout(tick, 60); // deixa o desfoque aparecer antes do primeiro cálculo
}

const REVIEW_ADV_LABELS = ['good', 'brilliant', 'terrible'];
function formatAdvantage(x){
  if (Math.abs(x) < 0.05) return '0' + t('num.decimal') + '0';
  return (x > 0 ? '+' : '\u2212') + Math.abs(x).toFixed(1).replace('.', t('num.decimal'));
}
// Lance Ótimo/Brilhante/Erro sem pontos na sequência: explica só pela vantagem (do ponto de vista de quem jogou).
function advantageSentence(step, ev){
  const sg = ev.player === 'X' ? 1 : -1;
  const from = sg * review.bars[step - 1].v, to = sg * review.bars[step].v, d = to - from;
  const key = Math.abs(d) < 0.05 ? 'expl.adv.same' : d > 0 ? 'expl.adv.up' : 'expl.adv.down';
  return t(key, { p: ev.player, from: formatAdvantage(from), to: formatAdvantage(to) });
}

function computeReviewStep(step){
  const ev = reviewEval(step);
  review.bars[step] = advantageValue(review.states[step], true);
  if (ev.label){
    try {
      ev.expl = explainMove(review.states[step - 1], ev.q, ev.c, ev.player, ev.label, ev.dbg.pre);
    } catch (err){
      console.error('Falha ao explicar a jogada:', err);
    }
    if (ev.expl){
      // Com sequência de pontos, a descrição é a da sequência. Sem ela, entra o PORQUÊ (reasons.js);
      // só se nenhum motivo for confirmado cai na frase da vantagem.
      ev.desc = ev.expl.text;
      const noSequence = ev.expl.events === 0;
      if (noSequence && (REVIEW_ADV_LABELS.indexOf(ev.label) >= 0 || ev.label === 'bad' || ev.label === 'neutral')){
        const why = ev.expl.why;
        const fallback = !why && REVIEW_ADV_LABELS.indexOf(ev.label) >= 0 ? advantageSentence(step, ev) : '';
        ev.desc = [ev.expl.text, why, fallback].filter(Boolean).join(' ');
      }
    }
  }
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
  const alt = ev && ev.label && ev.expl && ev.expl.alt;
  card.hidden = !alt;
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
    if (review.showBest && expl.alt){
      const rings = [{ ...expl.best }].concat(expl.alt.path.map(([q, c, p]) => ring(q, c, p)));
      if (rings.length || expl.alt.arrows.length) autoMarks = { rings, arrows: expl.alt.arrows };
    } else {
      const rings = expl.path.map(([q, c, p]) => ring(q, c, p));
      if (rings.length || expl.arrows.length) autoMarks = { rings, arrows: expl.arrows };
    }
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
  autoMarks = null;
  drawMarks();
  setReviewLoading(false);
  document.getElementById('rnCard').hidden = true;
  document.getElementById('rnBestCard').hidden = true;
  document.getElementById('reviewNote').style.display = 'none';
  document.getElementById('reviewNav').style.display = 'none';
}

// Avalia (uma vez só) o lance de número "step" (1 = primeiro).
function reviewEval(step){
  if (!review.evals[step]){
    const before = review.states[step - 1];
    const idx = review.moves[step - 1];
    const q = Math.floor(idx / 9), c = idx % 9;
    const dbg = {};
    let label = null;
    try {
      label = evaluateMove(before, review.states[step], q, c, before.currentPlayer, dbg);
    } catch (err){
      console.error('Falha na avaliação da jogada:', err);
    }
    review.evals[step] = { q, c, player: before.currentPlayer, label, dbg };
  }
  return review.evals[step];
}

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
