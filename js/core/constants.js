/*
 * Constantes do jogo e notação das jogadas.
 * Sem dependências. Carrega primeiro.
 */

const NUM_Q = 9;
const QUADRANT_LETTERS = ['a','b','c','d','e','f','g','h','i'];
// Notação: jogada = símbolo minúsculo, hífen, quadrante maiúsculo e casa (x-A2);
// quadrante citado sozinho = letra maiúscula (quadrante C).
function quadrantName(q){ return QUADRANT_LETTERS[q].toUpperCase(); }
function moveName(player, q, c){ return player.toLowerCase() + '-' + quadrantName(q) + (c + 1); }
const SUDDEN_DEATH_THRESHOLD = 5;
const SERIES_TARGET_WINS = 2;
const NEXT_GAME_DELAY_MS = 20000;
const ENDGAME_REVEAL_DELAY_MS = 700;
const CLOCK_MS_PER_MINUTE = 60000;
const CLOCK_LOW_MS = 20000;
const IMPOSTOR_CHARGES_START = 3;
const MALTESE_CELLS = [1, 3, 5, 7]; // casas 2, 4, 6, 8
const TACTIC_INFO = {
  maltese: { key: 'tactic.maltese' },
  impostor: { key: 'tactic.impostor' }
};

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

const LINE_COORDS = {
  '0,1,2': {x1:8,  y1:16.6, x2:91.6, y2:16.6},
  '3,4,5': {x1:8,  y1:50,   x2:91.6, y2:50},
  '6,7,8': {x1:8,  y1:83.3, x2:91.6, y2:83.3},
  '0,3,6': {x1:16.6, y1:8,  x2:16.6, y2:91.6},
  '1,4,7': {x1:50,   y1:8,  x2:50,   y2:91.6},
  '2,5,8': {x1:83.3, y1:8,  x2:83.3, y2:91.6},
  '0,4,8': {x1:12, y1:12, x2:88, y2:88},
  '2,4,6': {x1:88, y1:12, x2:12, y2:88}
};
