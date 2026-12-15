/*
 * Motivos da jogada (revisão): explica POR QUE uma jogada ajudou ou atrapalhou quando não há uma
 * sequência de pontos para mostrar (estilo dos comentários do Chess.com: frase curta com causa e consequência).
 * Dois blocos: (1) o perfil de cada configuração de quadrante (ameaças, fileiras abertas, quem domina);
 * (2) os motivos da jogada, comparando a posição antes e depois. Puro (sem DOM).
 * Depende de: constants.js, rules.js, evaluator.js, i18n (t)
 */

// ---------------------------------------------------------------------
// 1) Perfil de um quadrante (9 casas: 'X', 'O' ou null)
//   threats[p] = fileiras com 2 marcas de p e a terceira livre (p fecha o quadrante no próximo lance dele)
//   open[p]    = fileiras ainda possíveis para p que já têm marca dele e nenhuma do adversário
//   chance[p]  = chance de p fechar o quadrante (mesma fórmula do avaliador)
//   edge       = chance[X] - chance[O]  (positivo = X domina)
// Estudo das configurações: tools/quadrants/study.js
// ---------------------------------------------------------------------
const WHY_CFG = {
  leadMin: 0.25,      // |edge| a partir do qual um lado "domina" o quadrante (ver tools/quadrants/study.js)
  earlyMoves: 81,     // o peso dos movimentos perigosos cai de 1,4 (início) para 0,6 (fim) ao longo dos 81 lances
  strongMin: 7,       // peso mínimo para um motivo "Decente" ser comentado
  confirmGain: 0.1    // um motivo negativo só vale se outra jogada SEM esse defeito era pelo menos tanto melhor
};
const quadrantProfileCache = new Map();

function quadrantProfile(cells){
  const key = cells.map((v) => v || '.').join('');
  let p = quadrantProfileCache.get(key);
  if (p) return p;
  const threats = { X: 0, O: 0 }, open = { X: 0, O: 0 }, miss = { X: 1, O: 1 };
  for (const line of WIN_LINES){
    let x = 0, o = 0;
    for (const i of line){ if (cells[i] === 'X') x++; else if (cells[i] === 'O') o++; }
    if (o === 0){
      miss.X *= 1 - EVAL_CFG.lineWeights[x];
      if (x > 0){ open.X++; if (x === 2) threats.X++; }
    }
    if (x === 0){
      miss.O *= 1 - EVAL_CFG.lineWeights[o];
      if (o > 0){ open.O++; if (o === 2) threats.O++; }
    }
  }
  const chance = { X: 1 - miss.X, O: 1 - miss.O };
  p = { threats, open, chance, edge: chance.X - chance.O, empties: cells.filter((v) => v === null).length };
  quadrantProfileCache.set(key, p);
  return p;
}
// Quem domina o quadrante sem ameaça imediata: 'X', 'O' ou null.
function quadrantLeader(profile){
  if (profile.edge >= WHY_CFG.leadMin) return 'X';
  if (profile.edge <= -WHY_CFG.leadMin) return 'O';
  return null;
}

// ---------------------------------------------------------------------
// 2) Motivos da jogada
// ---------------------------------------------------------------------
function whyCells(state, q){ return state.cells.slice(q * 9, q * 9 + 9); }

// Quadrante em que o jogador podia fechar um ponto agora (ou null): calculado uma vez por posição.
function whyContext(before, player){
  for (const [mq, mc] of evalLegalMoves(before)){
    if (evalPlay(before, mq, mc).scores[player] > before.scores[player]) return { pointQ: mq };
  }
  return { pointQ: null };
}

// ctx = { gaveFreeChoice, alt, pointQ } (alt = melhor outra candidata, com .q .c .after)
function whyReasons(before, after, q, c, player, ctx){
  const opp = evalOther(player);
  const out = [];
  const filled = before.cells.filter((v) => v !== null).length;
  const phase = 1.4 - 0.8 * Math.min(1, filled / WHY_CFG.earlyMoves); // início pesa mais
  const add = (key, pol, w, params) => out.push({ key, pol, w, params: params || {} });
  const P = { p: player, o: opp };
  const gain = after.scores[player] - before.scores[player];

  // --- para onde o adversário é mandado
  if (!after.gameOver){
    if (after.activeQuadrant === null){
      if (ctx.gaveFreeChoice) add('why.freeDecided', -1, 9 * phase, { ...P, q: quadrantName(c) });
    } else if (after.quadrantStatus[after.activeQuadrant] === null){ // quadrante já ganho não vale mais ponto
      const tq = after.activeQuadrant, prof = quadrantProfile(whyCells(after, tq));
      const qn = quadrantName(tq);
      if (prof.threats[opp] >= 1){
        add(prof.threats[opp] >= 2 ? 'why.threat2' : 'why.threat', -1, 10, { ...P, q: qn });
      } else if (prof.threats[player] >= 1){
        add('why.forcesDefend', 1, 8, { ...P, q: qn });
      } else {
        const lead = quadrantLeader(prof);
        if (lead === opp) add('why.dominated', -1, 7 * phase, { ...P, q: qn });
        else if (lead === player) add('why.dominates', 1, 6 * phase, { ...P, q: qn });
        else if (prof.open[opp] === 0) add('why.sendsNeutral', 1, 3, { ...P, q: qn });
      }
    }
  }

  // --- o que a jogada faz no próprio quadrante
  const bq = quadrantProfile(whyCells(before, q));
  const aq = after.quadrantStatus[q] === null ? quadrantProfile(whyCells(after, q)) : null;
  if (before.quadrantStatus[q] === null && blockedOpponentThreat(before, q, c, opp)) add('why.blocks', 1, 8, { ...P, q: quadrantName(q) });
  if (aq){
    if (aq.threats[player] > bq.threats[player]){
      add(aq.threats[player] >= 2 ? 'why.makesFork' : 'why.makesThreat', 1, aq.threats[player] >= 2 ? 10 : 7, { ...P, q: quadrantName(q) });
    }
    if (aq.threats[opp] >= 1 && bq.threats[opp] >= 1){
      add('why.leftThreat', -1, 3, { ...P, q: quadrantName(q) });
    }
  }

  // --- o que deixou passar
  if (gain <= 0 && ctx.pointQ !== null && ctx.pointQ !== undefined){
    add('why.missedPoint', -1, 9, { ...P, q: quadrantName(ctx.pointQ) });
  }
  if (ctx.alt && ctx.alt.after.quadrantStatus[ctx.alt.q] === null){
    const ap = quadrantProfile(whyCells(ctx.alt.after, ctx.alt.q)), abase = quadrantProfile(whyCells(before, ctx.alt.q));
    const mine = aq ? aq.threats[player] - bq.threats[player] : 0;
    if (ap.threats[player] > abase.threats[player] && mine <= 0 && !(ctx.alt.q === q)){
      add('why.missedThreat', -1, 5 * phase, { ...P, q: quadrantName(ctx.alt.q) });
    }
  }
  return out;
}

// Texto (até 2 frases) conforme a nota: erros/imprecisões falam do que deu errado; Ótimo/Brilhante/Decente, do que deu certo.
function whyText(reasons, label){
  const wantPol = (label === 'bad' || label === 'terrible') ? -1 : 1;
  let list = reasons.filter((r) => r.pol === wantPol).sort((a, b) => b.w - a.w);
  if (label === 'neutral') list = list.filter((r) => r.w >= WHY_CFG.strongMin);
  if (!list.length) return '';
  const picked = [list[0]];
  if (list[1] && list[1].w >= 0.6 * list[0].w && list[1].key !== list[0].key) picked.push(list[1]);
  return picked.map((r) => t(r.key, r.params)).join(' ');
}

// Motivos CONFIRMADOS pelo avaliador, em texto. Um motivo negativo só aparece se havia outra jogada sem esse
// defeito que o avaliador achava melhor; um positivo só se for algo que a maioria das outras jogadas não fazia.
function explainWhy(before, q, c, player, label, cands, cache){
  if (!label || label === 'safe' || label === 'forced' || label === 'equal') return '';
  const me = cands.find((x) => x.q === q && x.c === c);
  if (!me) return '';
  const others = cands.filter((x) => x !== me);
  if (!others.length) return '';
  const base = whyContext(before, player);
  const info = classifyCandidate(before, cands, me, player, cache);
  const bestAlt = others.slice().sort((a, b) => b.val - a.val)[0];
  const mine = whyReasons(before, me.after, q, c, player, { ...base, gaveFreeChoice: info.gaveFreeChoice, alt: bestAlt });
  const alts = others.map((x) => ({
    val: x.val,
    keys: new Set(whyReasons(before, x.after, x.q, x.c, player,
      { ...base, gaveFreeChoice: !x.after.gameOver && x.after.activeQuadrant === null, alt: null }).map((r) => r.key))
  }));
  const better = alts.filter((a) => a.val >= me.val + WHY_CFG.confirmGain);
  const confirmed = mine.filter((r) => {
    if (r.key === 'why.missedThreat') return better.length > 0;                    // já vem de uma alternativa concreta
    if (r.pol < 0) return better.some((a) => !a.keys.has(r.key));
    return alts.filter((a) => a.keys.has(r.key)).length < alts.length / 2;
  });
  return whyText(confirmed, label);
}
