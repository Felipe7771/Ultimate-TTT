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
  strongMin: 7,       // peso mínimo para um motivo "Decente" ser comentado (abaixo disso entram as descrições simples)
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
//   Cada motivo: { key, pol, w, params, viz() }.  pol: -1 problema, +1 acerto, 0 descrição neutra.
//   viz() devolve as marcações que DESENHAM o motivo no tabuleiro: { rings, arrows, paints }
//   (anel = casa, seta verde = deslocamento de quadrante, paint = quadrante pintado).
// ---------------------------------------------------------------------
function whyCells(state, q){ return state.cells.slice(q * 9, q * 9 + 9); }
const whyColor = (p) => (p === 'X' ? 'red' : 'blue');

// Fileiras de p com 2 marcas e a terceira casa livre: [{ marks:[i,i], free:i }] (índices 0-8 no quadrante).
function whyThreatLines(cells, p){
  const out = [];
  for (const line of WIN_LINES){
    const marks = line.filter((i) => cells[i] === p), free = line.filter((i) => cells[i] === null);
    if (marks.length === 2 && free.length === 1) out.push({ marks, free: free[0] });
  }
  return out;
}
// Anéis das fileiras ameaçadas: marcas sólidas, casa que fecha tracejada.
function whyRingLines(q, lines, p){
  const rings = [];
  for (const l of lines){
    l.marks.forEach((i) => rings.push({ i: q * 9 + i, color: whyColor(p) }));
    rings.push({ i: q * 9 + l.free, color: whyColor(p), dashed: true });
  }
  return rings;
}
function whyRingMarks(q, cells, p){
  const rings = [];
  cells.forEach((v, i) => { if (v === p) rings.push({ i: q * 9 + i, color: whyColor(p) }); });
  return rings;
}

// Quadrante em que o jogador podia fechar um ponto agora: calculado uma vez por posição.
function whyContext(before, player){
  for (const [mq, mc] of evalLegalMoves(before)){
    if (evalPlay(before, mq, mc).scores[player] > before.scores[player]) return { pointQ: mq, pointI: mq * 9 + mc };
  }
  return { pointQ: null, pointI: null };
}

// ctx = { gaveFreeChoice, alt, pointQ, pointI } (alt = melhor outra candidata, com .q .c .after)
function whyReasons(before, after, q, c, player, ctx){
  const opp = evalOther(player);
  const out = [];
  const filled = before.cells.filter((v) => v !== null).length;
  const phase = 1.4 - 0.8 * Math.min(1, filled / WHY_CFG.earlyMoves); // início pesa mais
  const add = (key, pol, w, params, viz) => out.push({ key, pol, w, params: params || {}, viz: viz || (() => ({})) });
  const P = { p: player, o: opp };
  const me = q * 9 + c;
  const gain = after.scores[player] - before.scores[player];
  // Marcação de "mandou o adversário para o quadrante tq": seta do lance até o centro de tq + quadrante pintado.
  const send = (tq, kind, extraRings) => () => ({
    paints: [{ q: tq, kind }],
    arrows: me === tq * 9 + 4 ? [] : [{ from: me, to: tq * 9 + 4 }],
    rings: extraRings ? extraRings() : []
  });

  // --- ponto do próprio lance
  if (gain > 0 && after.quadrantWinLine[q]){
    add('why.scores', 1, 6, { ...P, q: quadrantName(q) }, () => ({
      rings: after.quadrantWinLine[q].split(',').map((i) => ({ i: q * 9 + Number(i), color: whyColor(player) }))
    }));
  }

  // --- para onde o adversário é mandado
  if (!after.gameOver){
    if (after.activeQuadrant === null){
      if (ctx.gaveFreeChoice) add('why.freeDecided', -1, 9 * phase, { ...P, q: quadrantName(c) }, send(c, 'danger'));
      else add('why.freeForced', 0, 1, { ...P, q: quadrantName(c) }, send(c, 'soft'));
    } else if (after.quadrantStatus[after.activeQuadrant] !== null){
      const tq = after.activeQuadrant;
      add('why.sendsWon', 1, 3, { ...P, q: quadrantName(tq) }, send(tq, 'soft'));
    } else {
      const tq = after.activeQuadrant, cells = whyCells(after, tq), prof = quadrantProfile(cells);
      const qn = quadrantName(tq);
      if (prof.threats[opp] >= 1){
        add(prof.threats[opp] >= 2 ? 'why.threat2' : 'why.threat', -1, 10, { ...P, q: qn },
          send(tq, 'danger', () => whyRingLines(tq, whyThreatLines(cells, opp), opp)));
      } else if (prof.threats[player] >= 1){
        add('why.forcesDefend', 1, 8, { ...P, q: qn },
          send(tq, 'good', () => whyRingLines(tq, whyThreatLines(cells, player), player)));
      } else {
        const lead = quadrantLeader(prof);
        if (lead === opp) add('why.dominated', -1, 7 * phase, { ...P, q: qn }, send(tq, 'danger', () => whyRingMarks(tq, cells, opp)));
        else if (lead === player) add('why.dominates', 1, 6 * phase, { ...P, q: qn }, send(tq, 'good', () => whyRingMarks(tq, cells, player)));
        else if (prof.open[opp] === 0) add('why.sendsNeutral', 1, 3, { ...P, q: qn }, send(tq, 'soft'));
        else add('why.sendsBalanced', 1, 2, { ...P, q: qn }, send(tq, 'soft'));
      }
    }
  }

  // --- o que a jogada faz no próprio quadrante
  const bq = quadrantProfile(whyCells(before, q));
  const aq = after.quadrantStatus[q] === null ? quadrantProfile(whyCells(after, q)) : null;
  if (before.quadrantStatus[q] === null && blockedOpponentThreat(before, q, c, opp)){
    add('why.blocks', 1, 8, { ...P, q: quadrantName(q) }, () => ({
      rings: whyRingLines(q, whyThreatLines(whyCells(before, q), opp).filter((l) => l.free === c), opp)
        .filter((r) => !r.dashed).concat([{ i: me, color: whyColor(player), dashed: true }])
    }));
  }
  if (aq){
    if (aq.threats[player] > bq.threats[player]){
      const fork = aq.threats[player] >= 2;
      add(fork ? 'why.makesFork' : 'why.makesThreat', 1, fork ? 10 : 7, { ...P, q: quadrantName(q) },
        () => ({ rings: whyRingLines(q, whyThreatLines(whyCells(after, q), player), player) }));
    }
    if (aq.threats[opp] >= 1 && bq.threats[opp] >= 1){
      add('why.leftThreat', -1, 3, { ...P, q: quadrantName(q) },
        () => ({ rings: whyRingLines(q, whyThreatLines(whyCells(after, q), opp), opp) }));
    }
    if (aq.open[player] > bq.open[player]){
      add('why.opens', 1, 4, { ...P, q: quadrantName(q), n: aq.open[player] });
    }
  }

  // --- o que deixou passar
  if (gain <= 0 && ctx.pointQ !== null && ctx.pointQ !== undefined){
    add('why.missedPoint', -1, 9, { ...P, q: quadrantName(ctx.pointQ) },
      () => ({ rings: [{ i: ctx.pointI, color: whyColor(player), dashed: true }] }));
  }
  if (ctx.alt && ctx.alt.after.quadrantStatus[ctx.alt.q] === null){
    const ap = quadrantProfile(whyCells(ctx.alt.after, ctx.alt.q)), abase = quadrantProfile(whyCells(before, ctx.alt.q));
    const mine = aq ? aq.threats[player] - bq.threats[player] : 0;
    if (ap.threats[player] > abase.threats[player] && mine <= 0 && !(ctx.alt.q === q)){
      add('why.missedThreat', -1, 5 * phase, { ...P, q: quadrantName(ctx.alt.q) },
        () => ({ rings: [{ i: ctx.alt.q * 9 + ctx.alt.c, color: whyColor(player), dashed: true }] }));
    }
  }

  // --- descrições simples (sempre verdadeiras): garantem que nenhum lance fique sem explicação
  if (aq || after.quadrantStatus[q] !== null){
    const kind = c === 4 ? 'why.center' : (c % 2 === 0 ? 'why.corner' : null);
    if (kind) add(kind, 1, 1.5, { ...P, q: quadrantName(q) });
  }
  add('why.plain', 0, 0.5, { ...P, q: quadrantName(q) });
  return out;
}

// Junta as marcações dos motivos escolhidos.
function whyMarks(picked){
  const m = { rings: [], arrows: [], paints: [] };
  for (const r of picked){
    const v = r.viz();
    (v.rings || []).forEach((x) => m.rings.push(x));
    (v.arrows || []).forEach((x) => m.arrows.push(x));
    (v.paints || []).forEach((x) => m.paints.push(x));
  }
  return m;
}

// Até 2 frases: a segunda entra se tiver peso parecido com o da primeira e for de outro tipo.
function whyPick(list){
  list = list.slice().sort((a, b) => b.w - a.w);
  if (!list.length) return [];
  const picked = [list[0]];
  if (list[1] && list[1].w >= 0.6 * list[0].w && list[1].key !== list[0].key) picked.push(list[1]);
  return picked;
}
function whyFinish(picked){
  return { text: picked.map((r) => r.text || t(r.key, r.params)).join(' '), marks: whyMarks(picked) };
}

// Explicação em palavras + marcações, SEMPRE com pelo menos uma frase.
// Ordem de preferência: (1) motivos confirmados pelo avaliador; (2) fatos verdadeiros da jogada; (3) descrição simples.
// Um motivo negativo é "confirmado" se existia outra jogada sem esse defeito que o avaliador achava melhor;
// um positivo, se a maioria das outras jogadas não fazia isso.
// hasBest = o anel tracejado da melhor jogada está no tabuleiro.
function explainWhy(before, q, c, player, label, cands, cache, bestI){
  const me = cands.find((x) => x.q === q && x.c === c);
  const base = whyContext(before, player);
  const others = cands.filter((x) => x !== me);
  const info = me ? classifyCandidate(before, cands, me, player, cache) : { gaveFreeChoice: false };
  const bestAlt = others.slice().sort((a, b) => b.val - a.val)[0] || null;
  const mine = whyReasons(before, me.after, q, c, player, { ...base, gaveFreeChoice: info.gaveFreeChoice, alt: bestAlt });
  const alts = others.map((x) => ({
    val: x.val,
    keys: new Set(whyReasons(before, x.after, x.q, x.c, player,
      { ...base, gaveFreeChoice: !x.after.gameOver && x.after.activeQuadrant === null, alt: null }).map((r) => r.key))
  }));
  const better = alts.filter((a) => a.val >= me.val + WHY_CFG.confirmGain);
  const confirmed = (r) => {
    if (r.key === 'why.missedThreat') return better.length > 0;
    if (r.pol < 0) return better.some((a) => !a.keys.has(r.key));
    return alts.filter((a) => a.keys.has(r.key)).length < alts.length / 2;
  };
  const P0 = { p: player, o: evalOther(player) };
  const neg = mine.filter((r) => r.pol < 0), pos = mine.filter((r) => r.pol > 0 && r.key !== 'why.plain');
  const plain = mine.filter((r) => r.key === 'why.plain');
  let picked = [];
  if (label === 'miss'){
    // Engano: a frase principal é a punição que ficou de fora; um motivo concreto (se houver) vem em seguida.
    const lead = { key: 'why.missPunish', pol: -1, w: 99, params: { ...P0 }, viz: () => ({}) };
    const extra = whyPick(neg.filter(confirmed)).filter((r) => r.w >= 5).slice(0, 1);
    picked = [lead].concat(extra);
  } else if (label === 'bad' || label === 'terrible'){
    picked = whyPick(neg.filter(confirmed));
    if (!picked.length) picked = whyPick(neg);
    if (!picked.length){
      // Nada de errado a apontar na jogada em si: explica pela melhor jogada (anel tracejado) — o que ELA faz de bom.
      const alt = bestI !== null && bestI !== undefined ? others.find((x) => x.q * 9 + x.c === bestI) : null;
      if (alt){
        const ar = whyReasons(before, alt.after, alt.q, alt.c, player,
          { ...base, gaveFreeChoice: false, alt: null }).filter((r) => r.pol > 0 && r.w >= 3); // só motivos que convencem
        const top = whyPick(ar)[0];
        if (top){
          const s = t(top.key, top.params);
          picked = [{ key: 'why.betterWith', pol: -1, w: 1, viz: top.viz,
            text: t('why.betterWith', { what: s.charAt(0).toLowerCase() + s.slice(1) }) }];
        } else picked = [{ key: 'why.betterExists', pol: -1, w: 1, params: {}, viz: () => ({}) }];
      } else picked = [{ key: 'why.allBad', pol: -1, w: 1, params: {}, viz: () => ({}) }];
    }
  } else {
    const strong = (r) => r.w >= WHY_CFG.strongMin;
    picked = whyPick(pos.filter((r) => strong(r) && confirmed(r)));
    if (!picked.length) picked = whyPick(neg.filter(strong));
    if (!picked.length) picked = whyPick(pos);
    if (!picked.length) picked = plain.slice(0, 1);
  }
  return whyFinish(picked);
}
