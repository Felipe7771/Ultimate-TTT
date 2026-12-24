/*
 * Núcleo de regras — puro, sem DOM: usado pelo modo local, pelo Bigold e pela revisão.
 * Estado do jogo, applyMove, Morte Súbita/Afogamento, Cruz de Malta e Círculo Impostor.
 * Depende de: constants.js
 */

// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
function emptyGameState(timeControl){
  const ms = (timeControl || 0) * CLOCK_MS_PER_MINUTE;
  return {
    clocks: ms ? { X: ms, O: ms } : null, // tempo restante; null = sem tempo
    cells: Array(81).fill(null),
    quadrantStatus: Array(NUM_Q).fill(null),
    quadrantWinLine: Array(NUM_Q).fill(null),
    quadrantDoubled: Array(NUM_Q).fill(false),
    quadrantWinType: Array(NUM_Q).fill(null), // null | 'maltese' | 'impostor'
    impostorCharges: { X: IMPOSTOR_CHARGES_START, O: IMPOSTOR_CHARGES_START },
    scores: { X: 0, O: 0 },
    currentPlayer: 'X',
    activeQuadrant: null,
    gameOver: false,
    suddenDeath: false,
    sdLeader: null,
    endReason: null
  };
}

function getCell(state, q, c){ return state.cells[q * 9 + c]; }
function setCell(state, q, c, v){ state.cells[q * 9 + c] = v; }
function quadrantCells(state, q){ return state.cells.slice(q * 9, q * 9 + 9); }

function findWinLine(cells){
  for (const line of WIN_LINES){
    const [a,b,c] = line;
    if (cells[a] && cells[a] === cells[b] && cells[b] === cells[c]) return line;
  }
  return null;
}

function quadrantIsFull(state, q){ return quadrantCells(state, q).every(v => v !== null); }
function quadrantHasEmptyCell(state, q){ return quadrantCells(state, q).some(v => v === null); }

function isQuadrantPlayable(state, q){
  if (quadrantIsFull(state, q)) return false;
  if (state.activeQuadrant !== null && state.activeQuadrant !== q) return false;
  return true;
}

function allQuadrantsDecided(state){ return state.quadrantStatus.every(s => s !== null); }

// A partir do momento em que o estado inteiro (não uma jogada isolada)
// decide o vencedor de uma partida — usado tanto para o placar de série
// quanto para o texto de fim de jogo. Retorna 'X' | 'O' | null (empate).
function matchOutcome(state){
  // Por tempo, quem estourou é quem estava na vez — os pontos não contam.
  if (state.endReason === 'tempo') return state.currentPlayer === 'X' ? 'O' : 'X';
  if (state.endReason === 'afogamento') return state.sdLeader;
  if (state.scores.X > state.scores.O) return 'X';
  if (state.scores.O > state.scores.X) return 'O';
  return null;
}

// Modo Caos — Cruz de Malta: B, D, F e H (índices 1, 3, 5, 7) do mesmo
// jogador; o centro não importa.
function checkMalteseWin(cells, player){
  return MALTESE_CELLS.every((i) => cells[i] === player);
}

// Modo Caos — Círculo Impostor: a jogada em cIndex completa uma linha cujas
// outras 2 células são do oponente. Retorna a linha ou null.
function checkImpostorWin(cells, cIndex, player){
  if (cells[cIndex] !== player) return null;
  const opponent = player === 'X' ? 'O' : 'X';
  for (const line of WIN_LINES){
    if (!line.includes(cIndex)) continue;
    if (line.every((i) => i === cIndex || cells[i] === opponent)) return line;
  }
  return null;
}

// Aplica uma jogada válida ao estado (muta e retorna o mesmo objeto).
// opts (Modo Caos): { enabled, impostorArmed }. Ordem de checagem do
// quadrante: linha normal, Cruz de Malta, Círculo Impostor (só se armado e
// com carga), empate. O Impostor só gasta carga se de fato vencer.
function applyMove(state, qIndex, cIndex, player, opts){
  const chaos = !!(opts && opts.enabled);
  const armed = chaos && !!(opts && opts.impostorArmed);
  setCell(state, qIndex, cIndex, player);

  if (state.quadrantStatus[qIndex] === null){
    const cells = quadrantCells(state, qIndex);
    const winLine = findWinLine(cells);
    const isDoubledQuadrant = state.quadrantDoubled[qIndex];
    let tactic = null;
    let impostorLine = null; // fileira de 3 que o Círculo Impostor fechou (a tela desenha o traço nela)
    if (!winLine){
      if (chaos && checkMalteseWin(cells, player)) tactic = 'maltese';
      else if (armed && state.impostorCharges[player] > 0 && (impostorLine = checkImpostorWin(cells, cIndex, player))){
        tactic = 'impostor';
        state.impostorCharges[player] -= 1;
      }
    }
    if (winLine || tactic){
      state.quadrantStatus[qIndex] = player;
      state.quadrantWinLine[qIndex] = winLine ? winLine.join(',') : (impostorLine ? impostorLine.join(',') : null);
      state.quadrantWinType[qIndex] = tactic;
      state.scores[player] += isDoubledQuadrant ? 2 : 1;
    } else if (cells.every(v => v !== null)){
      state.quadrantStatus[qIndex] = 'draw';
    }
  }

  // Ativa a Morte Súbita assim que alguém chega a 5 pontos com quadrantes
  // ainda em aberto: os que restam passam a valer 2 pontos.
  if (!state.suddenDeath && !state.gameOver){
    const leader = state.scores.X >= SUDDEN_DEATH_THRESHOLD ? 'X'
                 : state.scores.O >= SUDDEN_DEATH_THRESHOLD ? 'O' : null;
    if (leader && !allQuadrantsDecided(state)){
      state.suddenDeath = true;
      state.sdLeader = leader;
      for (let i = 0; i < NUM_Q; i++){
        if (state.quadrantStatus[i] === null) state.quadrantDoubled[i] = true;
      }
    }
  }

  // Com a Morte Súbita ativa: se o máximo que o adversário do líder ainda
  // pode alcançar (pontos atuais + 2 por quadrante que ainda resta aberto)
  // já for menor que a pontuação do líder, não sobra nenhum cenário em que
  // o adversário vença ou empate — encerra na hora, a favor do líder
  // ("vitória por Afogamento"). Essa regra geral cobre tanto o caso de
  // vários empates quanto o de o líder emendar mais vitórias.
  if (state.suddenDeath && !state.gameOver){
    const opponent = state.sdLeader === 'X' ? 'O' : 'X';
    const openQuadrants = state.quadrantStatus.filter((s) => s === null).length;
    if (openQuadrants > 0){
      const opponentMax = state.scores[opponent] + 2 * openQuadrants;
      if (opponentMax < state.scores[state.sdLeader]){
        state.gameOver = true;
        state.endReason = 'afogamento';
      }
    }
  }

  if (!state.gameOver){
    const nextQ = cIndex;
    const nextPlayable = state.quadrantStatus[nextQ] === null
      ? quadrantHasEmptyCell(state, nextQ)
      : !quadrantIsFull(state, nextQ);
    state.activeQuadrant = nextPlayable ? nextQ : null;

    if (allQuadrantsDecided(state)){
      state.gameOver = true;
    } else {
      state.currentPlayer = state.currentPlayer === 'X' ? 'O' : 'X';
    }
  }
  return state;
}
