/*
 * Bigold — escolha da jogada. Usa o avaliador; sem DOM.
 * Depende de: rules.js, evaluator.js
 */

const BOT_TIE_MARGIN = 0.05; // lances até essa distância do melhor são sorteados

// elo (0–3000): a cada jogada, com chance 1 − elo/3000 o Bigold joga uma casa legal qualquer (sorteio uniforme);
// no resto das vezes joga o melhor lance do avaliador. 0 = sempre aleatório; 3000 = nunca erra de propósito.
// Sem elo (undefined) = 3000.
const BOT_ELO_MAX = 3000;
function botRandomChance(elo){
  const n = Number.isFinite(elo) ? Math.min(BOT_ELO_MAX, Math.max(0, elo)) : BOT_ELO_MAX;
  return 1 - n / BOT_ELO_MAX;
}

function chooseBotMove(state, elo){
  const player = state.currentPlayer;
  const moves = evalLegalMoves(state);
  if (moves.length <= 1) return moves[0] || null;
  if (Math.random() < botRandomChance(elo)){
    const r = moves[Math.floor(Math.random() * moves.length)];
    return [r[0], r[1]];
  }
  const cands = evalCandidates(state, player, moves);
  const bestVal = Math.max(...cands.map((x) => x.val));
  const bestTs = Math.max(...cands.map((x) => x.ts));
  const bestNet = Math.max(...cands.map((x) => x.net));
  let pool = cands.filter((x) => x.after.gameOver && matchOutcome(x.after) === player);
  if (!pool.length && !leadsToGuaranteedVictory(state, player)){
    pool = cands.filter((x) => leadsToGuaranteedVictory(x.after, player));
  }
  if (!pool.length){
    // Descarta o "ponto de graça" (mesmo critério de Erro do avaliador),
    // desde que sobre algo que a busca não considere Erro também.
    const safe = cands.filter((x) => {
      const gift = !!x.tac && x.tac.worstNet < 0 && (bestTs - x.ts) >= 1 && (bestNet - x.net) >= 1;
      return !gift && bestVal - x.val < EVAL_CFG.errorLoss;
    });
    pool = safe.length ? safe : cands;
  }
  const top = Math.max(...pool.map((x) => x.val));
  const picks = pool.filter((x) => top - x.val <= BOT_TIE_MARGIN);
  const pick = picks[Math.floor(Math.random() * picks.length)];
  return [pick.q, pick.c];
}
