/*
 * Avaliador de jogadas (v2): minimax com poda alfa-beta sobre o motor de regras real.
 * Notas, explicação da revisão, valor da barra de vantagem e instantâneos de posição.
 * Puro (sem DOM). Depende de: constants.js, rules.js
 */

// >>> AVALIADOR v2 (fonte: avaliador.js)
// ---------------------------------------------------------------------
// Avaliação de jogadas (v2) — feedback puramente visual e local: cada
// jogador só vê a nota das PRÓPRIAS jogadas, nunca é enviado a lugar nenhum.
// A nota nasce da COMPARAÇÃO com as outras jogadas que o
// jogador tinha: busca minimax (alfa-beta) de poucas jogadas à frente
// sobre o motor de regras real (applyMove), mais regras táticas para
// trocas de pontos. Ver "Especificação — Avaliação de Jogadas".
// ---------------------------------------------------------------------
// Símbolo do selo: texto, ou ícone SVG quando houver (selo 'forced').
function fillBadge(el, info){
  if (info.icon) el.innerHTML = info.icon; else el.textContent = info.symbol;
}
// Ícones SVG dos selos (todos desenhados, sem emoji nem texto): viewBox 16x16, cor = currentColor.
const BADGE_SVG = (inner) => '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' + inner + '</svg>';
// Exclamação e interrogação, centradas em cx, na escala sc (as duplas usam escala menor).
const badgeBang = (cx, sc) => '<g transform="translate(' + (8 - 8 * sc + (cx - 8)).toFixed(2) + ' ' + (8 - 8 * sc).toFixed(2) + ') scale(' + sc + ')">' +
  '<rect x="6.8" y="1.6" width="2.4" height="8.2" rx="1.2"/><circle cx="8" cy="13.1" r="1.4"/></g>';
const badgeQuest = (cx, sc) => '<g transform="translate(' + (8 - 8 * sc + (cx - 8)).toFixed(2) + ' ' + (8 - 8 * sc).toFixed(2) + ') scale(' + sc + ')">' +
  '<path d="M5.2 5.6a2.8 2.8 0 1 1 4.2 2.4c-1 .6-1.4 1.1-1.4 2.3" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="8" cy="13.1" r="1.4"/></g>';
const BADGE_ICONS = {
  brilliant: BADGE_SVG(badgeBang(4.7, 0.82) + badgeBang(11.3, 0.82)),
  good: BADGE_SVG(badgeBang(8, 1)),
  terrible: BADGE_SVG(badgeBang(4.4, 0.84) + badgeQuest(11.6, 0.84)),
  miss: BADGE_SVG(badgeQuest(4.7, 0.82) + badgeQuest(11.3, 0.82)),
  bad: BADGE_SVG(badgeQuest(8, 1)),
  neutral: BADGE_SVG('<path d="M3.3 8.6l3.1 3.1 6.3-7.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  equal: BADGE_SVG('<rect x="3" y="4.7" width="10" height="2.2" rx="1.1"/><rect x="3" y="9.1" width="10" height="2.2" rx="1.1"/>'),
  safe: BADGE_SVG('<path d="M8 .8c-.7 0-1.8.26-2.9.55-1.1.3-2.2.65-2.9.87a1.5 1.5 0 0 0-1 1.25c-.6 4.4.8 7.7 2.4 9.9a11.700 11.700 0 0 0 2.500 2.400c.4.27.75.48 1.050.62.28.13.58.24.83.24s.55-.11.83-.24c.3-.14.65-.35 1.050-.62a11.700 11.700 0 0 0 2.500-2.400c1.700-2.200 3-5.500 2.400-9.900a1.500 1.500 0 0 0-1-1.250c-.7-.22-1.800-.57-2.900-.87C9.800 1.060 8.700.8 8 .8"/>'),
  forced: BADGE_SVG('<path d="M7.596 7.304a.802.802 0 0 1 0 1.392l-6.363 3.692C.713 12.69 0 12.345 0 11.692V4.308c0-.653.713-.998 1.233-.696z"/><path d="M15.596 7.304a.802.802 0 0 1 0 1.392l-6.363 3.692C8.713 12.69 8 12.345 8 11.692V4.308c0-.653.713-.998 1.233-.696z"/>')
};
const MOVE_EVAL_INFO = {
  terrible: { symbol: '!?', icon: BADGE_ICONS.terrible, className: 'mb-terrible', animClass: 'badge-enter-hard', labelKey: 'eval.terrible' },
  miss: { symbol: '??', icon: BADGE_ICONS.miss, className: 'mb-miss', animClass: 'badge-enter-hard', labelKey: 'eval.miss' },
  bad: { symbol: '?', icon: BADGE_ICONS.bad, className: 'mb-bad', animClass: 'badge-enter-soft', labelKey: 'eval.bad' },
  neutral: { symbol: '✓', icon: BADGE_ICONS.neutral, className: 'mb-neutral', animClass: 'badge-enter-soft', labelKey: 'eval.neutral' },
  safe: { symbol: 'B', icon: BADGE_ICONS.safe, className: 'mb-safe', animClass: 'badge-enter-soft', labelKey: 'eval.safe' },
  equal: { symbol: '=', icon: BADGE_ICONS.equal, className: 'mb-equal', animClass: 'badge-enter-soft', labelKey: 'eval.equal' },
  good: { symbol: '!', icon: BADGE_ICONS.good, className: 'mb-good', animClass: 'badge-enter-soft', labelKey: 'eval.good' },
  forced: { symbol: '»', icon: BADGE_ICONS.forced, className: 'mb-forced', animClass: 'badge-enter-soft', labelKey: 'eval.forced' },
  brilliant: { symbol: '!!', icon: BADGE_ICONS.brilliant, className: 'mb-brilliant', animClass: 'badge-enter-hard', labelKey: 'eval.brilliant' }
};

// Constantes ajustáveis (calibrar jogando; ver tabela na especificação).
const EVAL_CFG = {
  depth: 4,                      // jogadas à frente (além da avaliada)
  wideDepth: 2,                  // profundidade quando há muitas candidatas (escolha livre)
  wideThreshold: 20,             // acima disso são "muitas candidatas"
  captureExtension: 2,           // jogadas extras só de captura no fim da busca
  freeChoiceBranching: 10,       // máx. de jogadas consideradas quando há escolha livre
  lineWeights: [0.05, 0.15, 0.6],// chance de fechar uma fileira com 0/1/2 marcas
  endBonus: 20,                  // partida encerrada pesa mais que qualquer posição
  impreciseLoss: 0.3,            // perda a partir da qual é Imprecisão (calibrado: 0,25 → 0,30 levou o acordo com a busca funda de 75% para 81%)
  punishForcedGain: 0.6,         // Engano por posição: a alternativa manda o adversário a um quadrante onde ele perde pelo menos isto
  punishMaxPlies: 6,             // tamanho máximo da sequência que pune
  punishCandidates: 4,           // quantas alternativas (as de maior valor) são testadas
  missOpponentLoss: 0.6,         // Engano: imprecisão do adversário só conta como "alta" a partir desta perda (Erro sempre conta)
  errorLoss: 0.9,                // perda a partir da qual é Erro
  greatGain: 0.75,               // ganho a partir do qual é Ótima
  brilliantNet: 2,               // saldo líquido na linha principal para Brilhante
  brilliantGap: 1.0,             // folga mínima sobre a 2ª melhor para Brilhante (calibrado: 0,5 dava 71% de precisão contra o oráculo, 1,0 dá 78%)
  guaranteeGap: 0.5,             // vitória garantida só é Brilhante se a jogada não era óbvia (folga mínima)
  tacMode: 'net'                 // Erro tático: 'net' = retorno no horizonte (saldo da linha); 'immediate' = só a resposta imediata
};

function quadrantValue(state, q){
  return (state.quadrantDoubled && state.quadrantDoubled[q]) ? 2 : 1;
}

// Clone completo do estado de jogo (tudo que applyMove lê ou escreve).
function cloneGameState(s){
  return {
    clocks: s.clocks ? { X: s.clocks.X, O: s.clocks.O } : null,
    cells: s.cells.slice(),
    quadrantStatus: s.quadrantStatus.slice(),
    quadrantWinLine: s.quadrantWinLine.slice(),
    quadrantDoubled: s.quadrantDoubled.slice(),
    quadrantWinType: s.quadrantWinType.slice(),
    impostorCharges: { X: s.impostorCharges.X, O: s.impostorCharges.O },
    scores: { X: s.scores.X, O: s.scores.O },
    currentPlayer: s.currentPlayer,
    activeQuadrant: s.activeQuadrant,
    gameOver: s.gameOver,
    suddenDeath: s.suddenDeath,
    sdLeader: s.sdLeader,
    endReason: s.endReason
  };
}

function evalOther(p){ return p === 'X' ? 'O' : 'X'; }

// Jogadas legais de quem está na vez (mesma regra de isQuadrantPlayable).
function evalLegalMoves(s){
  const moves = [];
  if (s.gameOver) return moves;
  for (let q = 0; q < NUM_Q; q++){
    if (s.activeQuadrant !== null && s.activeQuadrant !== q) continue;
    const base = q * 9;
    for (let c = 0; c < 9; c++){
      if (s.cells[base + c] === null) moves.push([q, c]);
    }
  }
  return moves;
}

function evalPlay(s, q, c){
  const t = cloneGameState(s);
  applyMove(t, q, c, t.currentPlayer);
  return t;
}

// Chance (0..1) de "player" fechar o quadrante q, a partir das fileiras
// que o adversário ainda não bloqueou. Quadrante decidido = 0.
function lineChance(s, q, player){
  if (s.quadrantStatus[q] !== null) return 0;
  const opp = evalOther(player);
  const base = q * 9;
  let notClosing = 1;
  for (const line of WIN_LINES){
    let marks = 0, blocked = false;
    for (const i of line){
      const v = s.cells[base + i];
      if (v === player) marks++;
      else if (v === opp){ blocked = true; break; }
    }
    if (!blocked) notClosing *= 1 - EVAL_CFG.lineWeights[marks];
  }
  return 1 - notClosing;
}

// V: positivo favorece X, negativo favorece O.
function positionValue(s){
  const d = s.scores.X - s.scores.O;
  if (s.gameOver) return d + EVAL_CFG.endBonus * Math.sign(d);
  let v = d;
  for (let q = 0; q < NUM_Q; q++){
    if (s.quadrantStatus[q] !== null) continue;
    v += quadrantValue(s, q) * (lineChance(s, q, 'X') - lineChance(s, q, 'O'));
  }
  return v;
}

// Filhos ordenados: capturas primeiro, depois pelo V estático (do ponto de
// vista de quem joga). Com escolha livre, só os melhores EVAL_CFG.freeChoiceBranching.
function evalChildren(s){
  const sg = s.currentPlayer === 'X' ? 1 : -1;
  const mover = s.currentPlayer;
  const before = s.scores.X + s.scores.O;
  let kids = evalLegalMoves(s).map(([q, c]) => {
    const t = evalPlay(s, q, c);
    return { q, c, mover, t, capture: (t.scores.X + t.scores.O) > before, sv: sg * positionValue(t) };
  });
  kids.sort((a, b) => (Number(b.capture) - Number(a.capture)) || (b.sv - a.sv));
  if (s.activeQuadrant === null && kids.length > EVAL_CFG.freeChoiceBranching){
    kids = kids.slice(0, EVAL_CFG.freeChoiceBranching);
  }
  return kids;
}

// Continua só enquanto houver captura, pra não avaliar no meio de uma troca.
function evalQuiesce(s, ext){
  const stand = positionValue(s);
  if (s.gameOver || ext <= 0) return { v: stand, line: [] };
  const maximizing = s.currentPlayer === 'X';
  let best = { v: stand, line: [] };
  for (const k of evalChildren(s)){
    if (!k.capture) continue;
    const r = evalQuiesce(k.t, ext - 1);
    if (maximizing ? r.v > best.v : r.v < best.v){
      best = { v: r.v, line: [[k.q, k.c, k.mover]].concat(r.line) };
    }
  }
  return best;
}

// Minimax com poda alfa-beta; devolve o valor (V) e a linha principal.
function evalSearch(s, depth, alpha, beta){
  if (s.gameOver) return { v: positionValue(s), line: [] };
  if (depth === 0) return evalQuiesce(s, EVAL_CFG.captureExtension);
  const maximizing = s.currentPlayer === 'X';
  let best = null;
  for (const k of evalChildren(s)){
    const r = evalSearch(k.t, depth - 1, alpha, beta);
    if (best === null || (maximizing ? r.v > best.v : r.v < best.v)){
      best = { v: r.v, line: [[k.q, k.c, k.mover]].concat(r.line) };
    }
    if (maximizing) alpha = Math.max(alpha, r.v); else beta = Math.min(beta, r.v);
    if (beta <= alpha) break;
  }
  return best;
}

function evalReplayLine(s, line){
  const t = cloneGameState(s);
  for (const [q, c, p] of line){
    if (t.gameOver) break;
    applyMove(t, q, c, p);
  }
  return t;
}

// Regra tática (sem busca): depois da jogada, o adversário pode fechar um
// quadrante na hora? Para cada captura dele, vejo o que eu fecho em
// seguida (1 jogada). Saldo da troca = o que eu ganhei agora + o que
// recupero − o que ele leva; vale o pior caso entre as capturas dele.
// Retorna null se ele não tem captura imediata.
function evalTactical(beforeState, afterState, player){
  if (afterState.gameOver) return null;
  const opp = evalOther(player);
  const myGainNow = afterState.scores[player] - beforeState.scores[player];
  let worst = null;
  for (const [q, c] of evalLegalMoves(afterState)){
    const t = evalPlay(afterState, q, c);
    const oppGain = t.scores[opp] - afterState.scores[opp];
    if (oppGain <= 0) continue;
    let recapture = 0;
    if (!t.gameOver){
      for (const [rq, rc] of evalLegalMoves(t)){
        const u = evalPlay(t, rq, rc);
        recapture = Math.max(recapture, u.scores[player] - t.scores[player]);
      }
    }
    const net = myGainNow + recapture - oppGain;
    if (worst === null || net < worst) worst = net;
  }
  return worst === null ? null : { worstNet: worst };
}

// Se eu já garanto a vitória final da partida com essa jogada (o máximo
// que o adversário ainda pode somar, considerando o valor real de cada
// quadrante que resta, fica menor que minha pontuação atual).
function leadsToGuaranteedVictory(state, player){
  const opponent = evalOther(player);
  let opponentMax = state.scores[opponent];
  for (let q = 0; q < NUM_Q; q++){
    if (state.quadrantStatus[q] === null) opponentMax += quadrantValue(state, q);
  }
  return opponentMax < state.scores[player];
}

// Se eu acabei de ocupar a célula que fechava uma ameaça do adversário
// (2 marcas dele em linha + essa célula livre) no MEU PRÓPRIO quadrante —
// só conta se esse quadrante ainda estava indeciso antes da jogada.
function blockedOpponentThreat(beforeState, qIndex, cIndex, opponent){
  if (beforeState.quadrantStatus[qIndex] !== null) return false;
  const base = qIndex * 9;
  return WIN_LINES.some((line) => {
    if (!line.includes(cIndex)) return false;
    let marks = 0;
    for (const i of line){
      if (i === cIndex) continue;
      if (beforeState.cells[base + i] === opponent) marks++;
    }
    return marks === 2;
  });
}

// Busca cada jogada legal: valor da posição (val, do ponto de vista de
// "player") e os dados táticos. Usada pelo avaliador e pelo bot.
function evalCandidates(beforeState, player, moves){
  const cfg = EVAL_CFG;
  const sg = player === 'X' ? 1 : -1;
  const baseDiff = sg * (beforeState.scores.X - beforeState.scores.O);
  const depth = moves.length > cfg.wideThreshold ? cfg.wideDepth : cfg.depth;
  return moves.map(([mq, mc]) => {
    const after = evalPlay(beforeState, mq, mc);
    const r = evalSearch(after, depth, -Infinity, Infinity);
    const end = evalReplayLine(after, r.line);
    const tac = evalTactical(beforeState, after, player);
    const myGainNow = after.scores[player] - beforeState.scores[player];
    return {
      q: mq, c: mc, after,
      val: sg * r.v,
      net: sg * (end.scores.X - end.scores.O) - baseDiff,
      tac,
      ts: tac ? tac.worstNet : myGainNow
    };
  });
}

// Avalia a jogada (qIndex, cIndex) feita por "player". beforeState é o
// estado COMPLETO antes da jogada (currentPlayer === player). Retorna a
// chave de MOVE_EVAL_INFO ('forced' quando só havia 1 jogada legal) ou null quando o estado não bate. afterState é o estado depois da jogada.
// dbg (opcional) recebe os números intermediários, pra teste/calibragem.
// Nota de uma candidata "me" comparada com todas as outras (cands).
// cache evita recalcular a posição anterior ao classificar várias.
function classifyCandidate(beforeState, cands, me, player, cache){
  const cfg = EVAL_CFG;
  const opponent = evalOther(player);
  const sg = player === 'X' ? 1 : -1;
  const qIndex = me.q, cIndex = me.c;
  const others = cands.filter((x) => x !== me);

  const vals = cands.map((x) => x.val).sort((a, b) => a - b);
  const best = vals[vals.length - 1];
  const median = vals[Math.floor(vals.length / 2)];
  const loss = best - me.val;
  const gain = me.val - median;
  const gap = me.val - Math.max(...others.map((x) => x.val));
  const bestAltTs = Math.max(...others.map((x) => x.ts));
  const bestAltNet = Math.max(...others.map((x) => x.net));

  // Camada A (táticas). O ponto de graça só é Erro se, DENTRO DO HORIZONTE
  // da busca, eu realmente não recupero: o saldo de pontos da minha linha
  // principal fica pelo menos 1 abaixo do da melhor alternativa. (O modo
  // 'immediate' olhava só a resposta imediata e contradizia a busca.)
  const tacError = !!me.tac && me.tac.worstNet < 0 && (bestAltTs - me.ts) >= 1 &&
    (cfg.tacMode === 'immediate' || (bestAltNet - me.net) >= 1);
  const gaveFreeChoice = !me.after.gameOver && me.after.activeQuadrant === null &&
    others.some((x) => !x.after.gameOver && x.after.activeQuadrant !== null);

  // Camada C (absoluta): se a jogada deixa o jogador numa derrota já decidida
  // (a barra vai para o extremo contra ele) e a barra ANTES ainda não mostrava
  // isso, é Erro, mesmo que todas as alternativas percam igual (perda 0).
  let fellIntoLoss = false;
  if (me.val < -cfg.endBonus / 2){
    if (!cache.before) cache.before = advantageValue(beforeState);
    fellIntoLoss = cache.before.decided !== -sg;
  }

  let label = 'neutral';
  const wonGuarantee = leadsToGuaranteedVictory(me.after, player) &&
    !leadsToGuaranteedVictory(beforeState, player);
  if (wonGuarantee && gap >= cfg.guaranteeGap){
    label = 'brilliant';
  } else if (loss >= cfg.errorLoss || tacError || fellIntoLoss){
    label = 'terrible';
  } else if (loss >= cfg.impreciseLoss || gaveFreeChoice){
    label = 'bad';
  } else if (me.net >= cfg.brilliantNet && gap >= cfg.brilliantGap){
    label = 'brilliant';
  } else if ((me.tac && me.tac.worstNet > 0) || gain >= cfg.greatGain){
    label = 'good';
  } else if (me.tac && me.tac.worstNet === 0){
    label = 'equal';
  } else if (blockedOpponentThreat(beforeState, qIndex, cIndex, opponent)){
    label = 'safe';
  }
  return { label, loss, gain, gap, bestAltNet, bestAltTs, tacError, fellIntoLoss, gaveFreeChoice, wonGuarantee };
}

// O lance anterior do adversário foi grave o bastante para o seu ser cobrado? base = { label, loss } da nota-base dele.
function isOpponentMistake(base){
  return !!base && (base.label === 'terrible' || (base.label === 'bad' && base.loss >= EVAL_CFG.missOpponentLoss));
}

// Engano só existe se há uma sequência concreta que pune o adversário. Testa as melhores alternativas:
//  A) pontos: a alternativa fecha quadrante (ou tira um dele) e termina a linha à frente de onde o lance feito termina;
//  B) posição: a alternativa manda o adversário a um quadrante onde ele fica em desvantagem clara.
// Retorna { x, kind: 'point'|'forced', path } (path = lances seguintes, sem o da alternativa) ou null.
function findPunishment(beforeState, player, cands, me, cache){
  if (cache.punish !== undefined) return cache.punish;
  const cfg = EVAL_CFG;
  const opp = evalOther(player);
  const moves = cands.length;
  const depth = moves > cfg.wideThreshold ? cfg.wideDepth : cfg.depth;
  const top = cands.filter((x) => x !== me && x.val > me.val).sort((a, b) => b.val - a.val).slice(0, cfg.punishCandidates);
  let found = null;
  for (const x of top){
    const gainNow = x.after.scores[player] - beforeState.scores[player];
    const line = x.after.gameOver ? [] : evalSearch(x.after, depth, -Infinity, Infinity).line.slice(0, cfg.punishMaxPlies);
    const scored = pathScores(x.after, line);
    let cut = -1, gains = gainNow;
    scored.forEach((m, k) => { if (m.p === player && m.gain > 0){ cut = k; gains += m.gain; } });
    if (gains >= 1 && x.net >= 1 && x.net - me.net >= 1){
      let path;
      if (x.tac && x.tac.worstNet > 0){
        path = tacticalPath(x.after, player, x.tac.worstNet, gainNow);
        if (!path.length) path = line.slice(0, Math.max(cut + 1, 1));
      } else {
        path = line.slice(0, Math.max(cut + 1, 1));
      }
      found = { x, kind: 'point', path };
      break;
    }
    if (x.after.activeQuadrant !== null && !x.after.gameOver && x.val - me.val >= cfg.punishForcedGain && line.length){
      found = { x, kind: 'forced', path: line.slice(0, Math.min(3, line.length)) };
      break;
    }
  }
  cache.punish = found;
  return found;
}

// opts.opponentMistake: o lance anterior do adversário foi Erro ou Imprecisão alta (ver isOpponentMistake).
function evaluateMove(beforeState, afterState, qIndex, cIndex, player, dbg, opts){
  const cfg = EVAL_CFG;
  const opponent = evalOther(player);
  const sg = player === 'X' ? 1 : -1;
  const moves = evalLegalMoves(beforeState);
  if (beforeState.currentPlayer !== player) return null;
  // Quadrante forçado: só havia uma jogada legal, sem escolha e sem cálculo.
  if (moves.length === 1) return (moves[0][0] === qIndex && moves[0][1] === cIndex) ? 'forced' : null;
  if (moves.length === 0) return null;

  const cands = evalCandidates(beforeState, player, moves);
  const me = cands.find((x) => x.q === qIndex && x.c === cIndex);
  if (!me) return null;
  const cache = {};
  const res = classifyCandidate(beforeState, cands, me, player, cache);
  // Engano: o adversário errou e havia uma jogada Ótima/Brilhante (ou que o avaliador via claramente melhor)
  // que não foi escolhida; só rebaixa Imprecisão, Decente, Bloqueio e Troca (Erro e Ótimo/Brilhante ficam como estão).
  let label = res.label;
  if (opts && opts.opponentMistake && (label === 'bad' || label === 'neutral' || label === 'safe' || label === 'equal')){
    const strong = res.loss >= EVAL_CFG.impreciseLoss || cands.some((x) => {
      if (x === me) return false;
      const l = classifyCandidate(beforeState, cands, x, player, cache).label;
      return l === 'good' || l === 'brilliant';
    });
    // sem sequência que puna o adversário, não é Engano: fica a nota-base
    if (strong && findPunishment(beforeState, player, cands, me, cache)) label = 'miss';
  }
  // pre = busca já feita, reaproveitada por explainMove (a revisão libera depois).
  if (dbg) Object.assign(dbg, res, { baseLabel: res.label, label, net: me.net, ts: me.ts, tac: me.tac, candidates: cands.length, pre: { cands, cache } });
  return label;
}

// ---------------------------------------------------------------------
// Explicação da nota (usada na revisão). É uma PREVISÃO: a linha que a
// busca calcula, não o que aconteceu na partida. Só mostra caminho quando
// há uma sequência concreta (ponto marcado); ganho só de posição não
// exibe nada.
// ---------------------------------------------------------------------
const EXPLAIN_MAX = 4; // lances mostrados depois do lance avaliado
// Troca imediata: o adversário fecha um quadrante e eu respondo fechando
// outro (se der). wantNet escolhe qual captura dele (o pior caso).
function tacticalPath(afterState, player, worstNet, myGainNow){
  const opp = evalOther(player);
  for (const [q, c] of evalLegalMoves(afterState)){
    const t = evalPlay(afterState, q, c);
    const oppGain = t.scores[opp] - afterState.scores[opp];
    if (oppGain <= 0) continue;
    let best = 0, reply = null;
    if (!t.gameOver){
      for (const [rq, rc] of evalLegalMoves(t)){
        const g = evalPlay(t, rq, rc).scores[player] - t.scores[player];
        if (g > best){ best = g; reply = [rq, rc, player]; }
      }
    }
    if (myGainNow + best - oppGain !== worstNet) continue;
    return reply ? [[q, c, opp], reply] : [[q, c, opp]];
  }
  return [];
}

// Quem marcou ponto em cada lance de uma sequência.
function pathScores(state, path){
  let t = cloneGameState(state);
  return path.map(([q, c, p]) => {
    const before = t.scores[p];
    t = cloneGameState(t);
    applyMove(t, q, c, p);
    return { q, c, p, gain: t.scores[p] - before, next: t.activeQuadrant, over: t.gameOver };
  });
}

// Explicação completa: a sequência prevista (explainMoveCore) + o porquê em palavras (reasons.js).
const EXPLAIN_BEST_GAIN = 0.1; // vantagem mínima para marcar a melhor jogada quando o lance é só Decente
function explainMove(beforeState, q, c, player, label, pre){
  const result = explainMoveCore(beforeState, q, c, player, label, pre);
  result.why = '';
  result.whyMarks = null;
  try {
    if (label === 'forced'){
      result.why = t('why.forced');
      result.whyMarks = { rings: [], arrows: [], paints: [] };
    } else if (label){
      const cands = pre ? pre.cands : evalCandidates(beforeState, player, evalLegalMoves(beforeState));
      const w = explainWhy(beforeState, q, c, player, label, cands, pre ? pre.cache : {}, result.best ? result.best.i : null);
      result.why = w.text;
      result.whyMarks = w.marks;
    }
  } catch (err){
    console.error('Falha ao montar o porquê da jogada:', err);
  }
  return result;
}

function explainMoveCore(beforeState, q, c, player, label, pre){
  const result = { path: [], arrows: [], best: null, alt: null, events: 0, seq: '', text: '' };
  if (!label || label === 'safe' || label === 'forced') return result;
  const opp = evalOther(player);
  const moves = evalLegalMoves(beforeState);
  // pre = { cands, cache } vindos da avaliação do mesmo lance: evita repetir a busca.
  const cands = pre ? pre.cands : evalCandidates(beforeState, player, moves);
  const me = cands.find((x) => x.q === q && x.c === c);
  if (!me) return result;
  const cache = pre ? pre.cache : {};
  const classify = (x) => classifyCandidate(beforeState, cands, x, player, cache);
  const byVal = cands.filter((x) => x !== me).sort((a, b) => b.val - a.val);
  const depth = moves.length > EVAL_CFG.wideThreshold ? EVAL_CFG.wideDepth : EVAL_CFG.depth;

  // Sequência prevista a partir de um lance candidato, conforme a nota dele.
  const buildPath = (cand, lbl, inf) => {
    const gainNow = cand.after.scores[player] - beforeState.scores[player];
    const line = evalSearch(cand.after, depth, -Infinity, Infinity).line.slice(0, EXPLAIN_MAX);
    const scored = pathScores(cand.after, line);
    let p = [];
    if (lbl === 'terrible'){
      if (inf.tacError && cand.tac) p = tacticalPath(cand.after, player, cand.tac.worstNet, gainNow);
      if (!p.length){
        // corta no primeiro ponto dele que me deixa atrás na troca
        let net = gainNow, cut = -1, first = -1;
        scored.forEach((m, k) => {
          net += m.p === player ? m.gain : -m.gain;
          if (m.p === opp && m.gain > 0){
            if (first < 0) first = k;
            if (cut < 0 && net < 0) cut = k;
          }
        });
        if (cut < 0) cut = first;
        p = line.slice(0, cut + 1);
      }
    } else if (lbl === 'equal'){
      if (cand.tac) p = tacticalPath(cand.after, player, cand.tac.worstNet, gainNow);
    } else if (lbl === 'good' || lbl === 'brilliant'){
      if (cand.tac && cand.tac.worstNet > 0){
        p = tacticalPath(cand.after, player, cand.tac.worstNet, gainNow);
      } else {
        let cut = -1;
        scored.forEach((m, k) => { if (m.p === player && m.gain > 0) cut = k; });
        p = line.slice(0, cut + 1);
      }
    }
    return p;
  };

  // Setas verdes: cada lance aponta para a casa do lance seguinte (a resposta esperada).
  // free = quem ganha escolha livre no caminho.
  const buildArrows = (mq, mc, p) => {
    const arrows = [];
    let free = null;
    if (p.length){
      const chain = [[mq, mc, player]].concat(p);
      let st = cloneGameState(beforeState);
      for (let k = 0; k < chain.length - 1; k++){
        const [aq, ac, ap] = chain[k];
        st = cloneGameState(st);
        applyMove(st, aq, ac, ap);
        if (st.activeQuadrant === null){ free = free || evalOther(ap); continue; }
        const from = aq * 9 + ac, to = chain[k + 1][0] * 9 + chain[k + 1][1];
        if (from !== to) arrows.push({ from, to });
      }
    }
    return { arrows, free };
  };

  // Melhor jogada (para o botão "Melhor"): a casa, a sequência dela e as setas.
  const attachAlt = (x, lbl) => {
    const p = (lbl === 'equal' || lbl === 'good' || lbl === 'brilliant') ? buildPath(x, lbl, classify(x)) : [];
    const names = [moveName(player, x.q, x.c)].concat(p.map(([pq, pc, pp]) => moveName(pp, pq, pc)));
    const closes = x.after.scores[player] > beforeState.scores[player];
    result.alt = {
      i: x.q * 9 + x.c, label: lbl, path: p, arrows: buildArrows(x.q, x.c, p).arrows,
      move: names[0],
      detail: names.join(', ') // percurso mostrado pelo botão "Melhor lance" (só existe com sequência)
    };
  };

  // Casa melhor
  if (label === 'neutral'){
    const labelled = byVal.map((x) => ({ x, label: classify(x).label }));
    const hit = labelled.find((e) => e.label === 'brilliant') || labelled.find((e) => e.label === 'good');
    if (hit){
      result.best = { i: hit.x.q * 9 + hit.x.c, color: 'cyan', dashed: true };
      result.text = t(hit.label === 'brilliant' ? 'expl.hadBrilliant' : 'expl.hadGood');
      attachAlt(hit.x, hit.label);
    } else if (byVal[0] && byVal[0].val >= me.val + EXPLAIN_BEST_GAIN){
      // sem Ótima/Brilhante, mas havia uma jogada claramente melhor: o anel tracejado também a mostra
      result.best = { i: byVal[0].q * 9 + byVal[0].c, color: player === 'X' ? 'red' : 'blue', dashed: true };
      attachAlt(byVal[0], classify(byVal[0]).label);
    }
    return result;
  }
  let altX = null;
  if (label === 'miss'){
    // Engano: mostra a sequência que punia o adversário (a alternativa + os lances seguintes).
    const pun = findPunishment(beforeState, player, cands, me, cache);
    if (!pun) return result;
    const x = pun.x, p = pun.path;
    const names = [moveName(player, x.q, x.c)].concat(p.map(([pq, pc, pp]) => moveName(pp, pq, pc)));
    const ba = buildArrows(x.q, x.c, p);
    result.best = { i: x.q * 9 + x.c, color: player === 'X' ? 'red' : 'blue', dashed: true };
    result.alt = { i: x.q * 9 + x.c, label: 'good', path: p, arrows: ba.arrows, move: names[0], detail: names.join(', ') };
    result.seq = t('expl.punishSeq', { list: names.join(', ') });
    const parts = [];
    if (pun.kind === 'point'){
      const ev = pathScores(x.after, p).filter((m) => m.gain > 0);
      const closes = [];
      if (x.after.scores[player] > beforeState.scores[player]) closes.push(t('expl.closes', { move: moveName(player, x.q, x.c), q: quadrantName(x.q) }));
      ev.forEach((m) => closes.push(t('expl.closes', { move: moveName(m.p, m.q, m.c), q: quadrantName(m.q) })));
      parts.push(t('expl.punishPoint', { events: closes.join(t('expl.then')) }));
    } else {
      parts.push(t('expl.punishForced', { o: opp, q: quadrantName(x.after.activeQuadrant), move: names[0] }));
    }
    if (ba.free) parts.push(t('expl.free', { p: ba.free }));
    result.text = parts.join(' ');
    return result;
  }
  if (label === 'bad' || label === 'terrible'){
    let altLabel = null;
    altX = byVal.find((x) => {
      if (x.val < me.val) return false;
      const l = classify(x).label;
      if (l === 'bad' || l === 'terrible') return false;
      altLabel = l;
      return true;
    }) || null;
    if (altX){
      result.best = { i: altX.q * 9 + altX.c, color: player === 'X' ? 'red' : 'blue', dashed: true };
      attachAlt(altX, altLabel);
    }
    if (label === 'bad') return result;
  }

  // Caminho
  const info = classify(me);
  const path = buildPath(me, label, info);
  result.path = path;
  const arrowInfo = buildArrows(q, c, path);
  result.arrows = arrowInfo.arrows;
  const free = arrowInfo.free;

  // Frase
  const events = pathScores(me.after, path).filter((m) => m.gain > 0)
    .map((m) => t('expl.closes', { move: moveName(m.p, m.q, m.c), q: quadrantName(m.q) }));
  result.events = events.length;
  const parts = [];
  if (label === 'terrible' && info.fellIntoLoss) parts.push(t('expl.lost', { p: player }));
  if (events.length){
    parts.push(t(label === 'equal' ? 'expl.exchange' : 'expl.forecast', { events: events.join(t('expl.then')) }));
  }
  if (free) parts.push(t('expl.free', { p: free }));
  result.seq = path.length
    ? t('expl.moves', { list: [moveName(player, q, c)].concat(path.map(([pq, pc, pp]) => moveName(pp, pq, pc))).join(', ') })
    : '';
  result.text = parts.join(' ');
  return result;
}

// Valor da barra de vantagem para a posição ATUAL (estado depois da
// última jogada): positivo favorece X. Usa a mesma busca do avaliador, que
// é mais estável que o V estático (não balança no meio de uma troca).
// over  = partida encerrada (v é a diferença real de pontos);
// decided = +1/-1 quando a busca já enxerga o fim da partida a favor de X/O.
// Mate ("M3"): em quantos lances DE QUEM ESTÁ GANHANDO ele força o fim da partida com vitória,
// contra qualquer defesa (todas as jogadas do adversário, sem o corte da busca normal).
// Busca separada, só chamada quando a vitória já está decidida. Profundidade própria (em jogadas
// de ambos); estourou o orçamento de nós = null (sem M). Determinística: não depende de tempo.
const MATE_CFG = { maxPlies: 5, nodeBudget: 400000 };
function mateIn(state, winner){
  const opp = evalOther(winner);
  const ctx = { nodes: 0, over: false };
  const search = (s, plies) => {
    if (s.gameOver) return s.scores[winner] > s.scores[opp];
    if (plies === 0) return false;
    if (++ctx.nodes > MATE_CFG.nodeBudget){ ctx.over = true; return false; }
    const moves = evalLegalMoves(s);
    if (s.currentPlayer === winner){
      // tenta primeiro as que fecham quadrante
      const kids = moves.map(([q, c]) => { const t = evalPlay(s, q, c); return { t, g: t.scores[winner] - s.scores[winner] }; })
        .sort((a, b) => b.g - a.g);
      for (const k of kids) if (search(k.t, plies - 1)) return true;
      return false;
    }
    if (!moves.length) return false;
    for (const [q, c] of moves) if (!search(evalPlay(s, q, c), plies - 1)) return false;
    return true;
  };
  for (let p = 1; p <= MATE_CFG.maxPlies; p++){
    if (search(state, p)){
      const m = state.currentPlayer === winner ? Math.ceil(p / 2) : Math.floor(p / 2);
      return m > 0 ? m : null;
    }
    if (ctx.over) return null;
  }
  return null;
}

// withMate: acrescenta info.mate (número de lances do vencedor) quando a vitória está decidida e dentro do alcance.
function advantageValue(state, withMate){
  if (state.gameOver){
    return { v: state.scores.X - state.scores.O, over: true, decided: 0 };
  }
  if (state.cells.every((v) => v === null)) return { v: 0, over: false, decided: 0 };
  const wide = evalLegalMoves(state).length > EVAL_CFG.wideThreshold;
  const r = evalSearch(state, wide ? EVAL_CFG.wideDepth : EVAL_CFG.depth, -Infinity, Infinity);
  if (Math.abs(r.v) > EVAL_CFG.endBonus / 2){
    const sign = Math.sign(r.v);
    const info = { v: r.v - sign * EVAL_CFG.endBonus, over: false, decided: sign };
    if (withMate) info.mate = mateIn(state, sign > 0 ? 'X' : 'O');
    return info;
  }
  return { v: r.v, over: false, decided: 0 };
}

// Foto compacta e legível do estado (usada pra reportar posições na
// calibragem): cells = 81 chars ('.' vazio), qs = 9 chars ('.', X, O, d = empate).
function exportSnapshot(s){
  return {
    cells: s.cells.map((x) => x || '.').join(''),
    qs: s.quadrantStatus.map((x) => x === null ? '.' : x === 'draw' ? 'd' : x).join(''),
    dbl: s.quadrantDoubled.map((x) => x ? 1 : 0).join(''),
    sc: [s.scores.X, s.scores.O],
    cur: s.currentPlayer,
    act: s.activeQuadrant,
    sd: !!s.suddenDeath,
    sdL: s.sdLeader
  };
}

// Inverso de exportSnapshot: devolve um estado completo pronto pra applyMove.
function importSnapshot(o){
  const st = emptyGameState();
  st.cells = o.cells.split('').map((x) => x === '.' ? null : x);
  st.quadrantStatus = o.qs.split('').map((x) => x === '.' ? null : x === 'd' ? 'draw' : x);
  st.quadrantDoubled = o.dbl.split('').map((x) => x === '1');
  st.scores = { X: o.sc[0], O: o.sc[1] };
  st.currentPlayer = o.cur;
  st.activeQuadrant = o.act === undefined ? null : o.act;
  st.suddenDeath = !!o.sd;
  st.sdLeader = o.sdL || null;
  return st;
}
// <<< AVALIADOR v2
