// Coleta posições de partidas simuladas e, para cada jogada candidata, guarda os números da busca rasa
// (a do jogo) e da busca funda (referência), para reclassificar offline com outras constantes.
const fs = require('fs');
const A = require('./load.js');
const { EVAL_CFG } = A;
const seed0 = Number(process.argv[2]), budgetMs = Number(process.argv[3]) * 1000;
let s = seed0; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const start = Date.now(); const positions = [];

function feat(cands, beforeState, player){
  const opp = A.evalOther(player);
  return cands.map((x) => ({
    q: x.q, c: x.c, val: x.val, net: x.net, ts: x.ts,
    tac: x.tac ? x.tac.worstNet : null,
    over: !!x.after.gameOver, free: !x.after.gameOver && x.after.activeQuadrant === null,
    wg: A.leadsToGuaranteedVictory(x.after, player),
    blk: A.blockedOpponentThreat(beforeState, x.q, x.c, opp)
  }));
}

while (Date.now() - start < budgetMs){
  const st = A.emptyGameState(0); let ply = 0;
  const mode = rnd();   // estilo do jogo: forte, misto ou fraco
  const pBest = mode < 0.34 ? 0.8 : mode < 0.67 ? 0.5 : 0.2;
  while (!st.gameOver && Date.now() - start < budgetMs){
    const player = st.currentPlayer, moves = A.evalLegalMoves(st);
    if (moves.length === 0) break;
    let cands = null;
    if (moves.length > 1){
      cands = A.evalCandidates(st, player, moves);
      const d0 = EVAL_CFG.depth, w0 = EVAL_CFG.wideDepth;
      EVAL_CFG.depth = d0 + 2; EVAL_CFG.wideDepth = w0 + 1;
      const co = A.evalCandidates(st, player, moves);
      EVAL_CFG.depth = d0; EVAL_CFG.wideDepth = w0;
      const before = A.advantageValue(st);
      positions.push({
        ply, player, n: moves.length, beforeDecided: before.decided,
        wgBefore: A.leadsToGuaranteedVictory(st, player),
        sh: feat(cands, st, player), or: feat(co, st, player)
      });
    }
    // política: melhor, entre as 3 melhores, ou aleatória
    let pick;
    if (!cands) pick = moves[0];
    else {
      const r = rnd(), sorted = cands.slice().sort((a, b) => b.val - a.val);
      const k = r < pBest ? 0 : r < pBest + (1 - pBest) / 2 ? Math.floor(rnd() * Math.min(3, sorted.length)) : Math.floor(rnd() * sorted.length);
      pick = [sorted[k].q, sorted[k].c];
    }
    A.applyMove(st, pick[0], pick[1], player); ply++;
  }
}
fs.writeFileSync(`data_${seed0}.json`, JSON.stringify(positions));
console.log('seed', seed0, 'posições', positions.length, 'tempo', Math.round((Date.now() - start) / 1000) + 's');
