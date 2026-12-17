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

function stopBot(){
  if (botTimer){ clearTimeout(botTimer); botTimer = null; }
  document.getElementById('versus').classList.remove('show');
  botGame = null;
}

function startBotGame(){
  startLocalGame(false, false, 0); // zera tudo (inclusive o bot anterior)
  const human = Math.random() < 0.5 ? 'X' : 'O'; // quem for X começa
  botGame = { human, bot: evalOther(human), intro: true, lastMove: null };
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
  const delay = BOT_DELAY_MIN_MS + Math.random() * (BOT_DELAY_MAX_MS - BOT_DELAY_MIN_MS);
  botTimer = setTimeout(() => {
    botTimer = null;
    const move = chooseBotMove(localState);
    if (!move) return;
    botGame.lastMove = { before: cloneGameState(localState), q: move[0], c: move[1], player: botGame.bot };
    playLocalMove(move[0], move[1]);
  }, delay);
}
