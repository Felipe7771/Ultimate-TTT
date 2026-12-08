// Confere que classifyF == classifyCandidate (código real) em posições novas.
const A = require('./load.js'); const { classifyF } = require('./classify.js'); const { EVAL_CFG } = A;
let s = 777; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
let total = 0, bad = 0;
for (let g = 0; g < 6; g++){
  const st = A.emptyGameState(0);
  while (!st.gameOver){
    const player = st.currentPlayer, moves = A.evalLegalMoves(st);
    if (moves.length > 1){
      const cands = A.evalCandidates(st, player, moves);
      const opp = A.evalOther(player);
      const f = cands.map((x) => ({ q: x.q, c: x.c, val: x.val, net: x.net, ts: x.ts, tac: x.tac ? x.tac.worstNet : null,
        over: !!x.after.gameOver, free: !x.after.gameOver && x.after.activeQuadrant === null,
        wg: A.leadsToGuaranteedVictory(x.after, player), blk: A.blockedOpponentThreat(st, x.q, x.c, opp) }));
      const before = A.advantageValue(st);
      const P = { player, beforeDecided: before.decided, wgBefore: A.leadsToGuaranteedVictory(st, player) };
      const cache = {};
      cands.forEach((x, i) => { const real = A.classifyCandidate(st, cands, x, player, cache).label; const mine = classifyF(P, f, i, EVAL_CFG);
        total++; if (real !== mine){ bad++; if (bad < 5) console.log('DIFERE', real, mine); } });
    }
    const pick = moves[Math.floor(rnd() * moves.length)]; A.applyMove(st, pick[0], pick[1], st.currentPlayer);
  }
}
console.log('candidatas conferidas:', total, '| diferenças:', bad);
