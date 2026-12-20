/*
 * Atalho de depuração (tecla E): copia a posição e a nota da última jogada.
 * Depende de: eval-feedback.js, modes/review.js (em tempo de execução)
 */

// Atalho de depuração (tecla E, só no modo local sem Caos): copia a posição
// ANTES da última jogada avaliada, a jogada, a nota e os números por trás
// dela, pra eu poder reproduzir exatamente o caso. Nada é enviado a lugar
// nenhum — só vai pra área de transferência.
function exportLastEvaluation(rec){
  if (!rec){
    showNotification(t('debug.nothing'), t('debug.firstMove'));
    return;
  }
  const round = (v) => (typeof v === 'number' && isFinite(v)) ? Math.round(v * 1000) / 1000 : v;
  const d = rec.dbg || {};
  const payload = {
    v: 2,
    antes: rec.before,
    jogada: { q: rec.q, c: rec.c, jogador: rec.player },
    nota: rec.label,
    numeros: {
      perda: round(d.loss), ganho: round(d.gain), folga: round(d.gap), saldoLinha: round(d.net),
      taticoPior: d.tac ? d.tac.worstNet : null, ts: round(d.ts), melhorAlternativaTs: round(d.bestAltTs),
      erroTatico: d.tacError, deuEscolhaLivre: d.gaveFreeChoice, garantiuVitoria: d.wonGuarantee,
      candidatas: d.candidates
    },
    barra: lastBarInfo ? { v: round(lastBarInfo.v), fim: lastBarInfo.over, decidido: lastBarInfo.decided } : null,
    cfg: EVAL_CFG
  };
  const text = JSON.stringify(payload);
  const done = () => showNotification(t('debug.copied'), t('debug.copiedBody'));
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok){ done(); return; }
    } catch (err){ /* cai pro prompt */ }
    window.prompt(t('debug.copyPrompt'), text);
  };
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'e' && e.key !== 'E') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tgt = e.target;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return;
  if (review){
    if (review.step === 0){ showNotification(t('debug.nothing'), t('debug.reviewFirst')); return; }
    const ev = reviewEval(review.step);
    exportLastEvaluation({ before: exportSnapshot(review.states[review.step - 1]),
      q: ev.q, c: ev.c, player: ev.player, label: ev.label, dbg: ev.dbg });
    return;
  }
  if (!lastRendered || lastRendered.ctx.mode !== 'local' || lastRendered.ctx.chaos) return;
  // Contra o bot: E = última jogada do Bigold; Shift+E = a sua.
  if (lastRendered.ctx.bot && !e.shiftKey){
    const m = botGame && botGame.lastMove;
    if (!m){ showNotification(t('debug.nothing'), t('debug.botFirst')); return; }
    const after = cloneGameState(m.before);
    applyMove(after, m.q, m.c, m.player);
    const dbg = {};
    const label = evaluateMove(m.before, after, m.q, m.c, m.player, dbg);
    exportLastEvaluation({ before: exportSnapshot(m.before), q: m.q, c: m.c, player: m.player, label, dbg });
    return;
  }
  exportLastEvaluation(lastEvalRecord);
});
