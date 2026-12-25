/*
 * Bigold — controle da partida contra o bot: abertura, vez e jogada.
 * Depende de: local.js, bot-engine.js
 */

// ---------------------------------------------------------------------
// Bigold — o bot. É o modo local com um dos lados jogado pelo avaliador.
// ---------------------------------------------------------------------
const BOT_INTRO_MS = 2300;
const BOT_DELAY_MIN_MS = 800;
const BOT_DELAY_MAX_MS = 1500;
let botGame = null;     // { human, bot, intro, lastMove } | null
let botTimer = null;
let botJobId = 0;     // identifica a jogada do Bigold que está sendo pensada

// ELO do Bigold (0–3000): controle deslizante do menu, lembrado no navegador. Chance de lance aleatório = 1 − ELO/3000.
const BOT_ELO_KEY = 'uttt-bot-elo';
const BOT_ELO_DEFAULT = 1500;
function readBotElo(){
  try {
    const v = Number(localStorage.getItem(BOT_ELO_KEY));
    if (localStorage.getItem(BOT_ELO_KEY) !== null && Number.isFinite(v)) return Math.min(3000, Math.max(0, Math.round(v)));
  } catch (e) { /* sem armazenamento */ }
  return BOT_ELO_DEFAULT;
}
let botElo = readBotElo();
(function initBotEloControl(){
  const range = document.getElementById('botElo'), out = document.getElementById('botEloVal');
  range.value = botElo;
  out.textContent = botElo;
  range.addEventListener('input', () => {
    botElo = Number(range.value);
    out.textContent = botElo;
    try { localStorage.setItem(BOT_ELO_KEY, String(botElo)); } catch (e) { /* sem armazenamento */ }
  });
})();

function stopBot(){
  botJobId++;
  evalCancelTag('bot');
  if (botTimer){ clearTimeout(botTimer); botTimer = null; }
  document.getElementById('versus').classList.remove('show');
  botGame = null;
}

function startBotGame(){
  startLocalGame(false, false, 0); // zera tudo (inclusive o bot anterior)
  const human = Math.random() < 0.5 ? 'X' : 'O'; // quem for X começa
  botGame = { human, bot: evalOther(human), intro: true, lastMove: null, elo: botElo };
  lastEvalRecord = null;
  leaveBtn.style.display = 'inline-block';
  leaveBtn.textContent = t('btn.backToMenu');
  resetBtn.onclick = () => { startBotGame(); };

  document.getElementById('versusYou').className = 'versus-side you ' + human.toLowerCase();
  document.getElementById('versusBot').className = 'versus-side bot ' + botGame.bot.toLowerCase();
  pencilFillMark(document.getElementById('versusYouMark'), human);
  pencilFillMark(document.getElementById('versusBotMark'), botGame.bot);
  document.getElementById('versusFirst').textContent = human === 'X' ? t('versus.youFirst') : t('versus.botFirst');
  const versus = document.getElementById('versus');
  versus.classList.remove('show');
  void versus.offsetWidth; // reinicia a animação
  versus.classList.add('show');
  renderGame(localState, localCtx());

  botTimer = setTimeout(() => {
    versus.classList.remove('show');
    botGame.intro = false;
    renderGame(localState, localCtx());
    scheduleBotMove();
  }, BOT_INTRO_MS);
}

function scheduleBotMove(){
  if (!botGame || localState.gameOver || localState.currentPlayer !== botGame.bot) return;
  const game = botGame, job = ++botJobId;
  const delay = BOT_DELAY_MIN_MS + Math.random() * (BOT_DELAY_MAX_MS - BOT_DELAY_MIN_MS);
  // A busca roda no avaliador (fora da página) enquanto o Bigold "pensa"; a jogada só sai depois do atraso.
  const thinking = evalRun('bot', { state: cloneGameState(localState), elo: game.elo }, 0, 'bot');
  botTimer = setTimeout(() => {
    botTimer = null;
    thinking.then((move) => {
      if (job !== botJobId || botGame !== game || localState.gameOver || localState.currentPlayer !== game.bot) return;
      if (!move) return;
      game.lastMove = { before: cloneGameState(localState), q: move[0], c: move[1], player: game.bot };
      playLocalMove(move[0], move[1]);
    }).catch((err) => console.error('Falha na jogada do Bigold:', err));
  }, delay);
}
