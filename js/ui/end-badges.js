/*
 * Placar de selos do fim de jogo: os 3 selos que mais ocorreram para cada jogador, com a quantidade e o nome embaixo,
 * exibidos do melhor para o pior (esquerda -> direita).
 * Brilhante e Erro ganham vaga assim que houver pelo menos um; as demais vagas seguem a frequência.
 * Depende de: evaluator.js (MOVE_EVAL_INFO), modes/review.js (judgeEnsure), ui/pencil.js
 */

// Desempate entre selos com a mesma contagem (do mais ao menos grave/notável).
const END_BADGE_ORDER = ['brilliant', 'terrible', 'good', 'miss', 'bad', 'neutral', 'safe', 'equal'];
const END_BADGE_SLOTS = 3;
// Hierarquia de exibição, do selo mais positivo (esquerda) ao mais negativo (direita).
const END_BADGE_RANK = ['brilliant', 'good', 'neutral', 'safe', 'equal', 'bad', 'miss', 'terrible'];

// counts: { label: n } -> até 3 [label, n], já na ordem de exibição (melhor -> pior).
function endBadgePicks(counts){
  const present = END_BADGE_ORDER.filter((l) => counts[l] > 0);
  const must = ['brilliant', 'terrible'].filter((l) => counts[l] > 0);
  const rest = present.filter((l) => must.indexOf(l) < 0)
    .sort((a, b) => counts[b] - counts[a] || END_BADGE_ORDER.indexOf(a) - END_BADGE_ORDER.indexOf(b));
  const chosen = must.concat(rest.slice(0, Math.max(0, END_BADGE_SLOTS - must.length)));
  return chosen
    .sort((a, b) => END_BADGE_RANK.indexOf(a) - END_BADGE_RANK.indexOf(b))
    .map((l) => [l, counts[l]]);
}

function endBadgeCounts(job, player){
  const counts = {};
  job.evals.forEach((ev) => {
    if (!ev || ev.player !== player || !ev.label || ev.label === 'forced') return;
    counts[ev.label] = (counts[ev.label] || 0) + 1;
  });
  return counts;
}

function clearEndBadges(){
  ['X', 'O'].forEach((p) => {
    const elo = document.getElementById('egElo' + p);
    if (elo) elo.textContent = '';
    const el = document.getElementById('egBadges' + p);
    if (!el) return;
    el.textContent = '';
    delete el.dataset.key;
    el.className = 'eg-badges';
  });
}

function paintEndBadges(job){
  if (!job) return;
  const hide = job.ctx && job.ctx.bot ? (job.ctx.bot.human === 'X' ? 'O' : 'X') : null; // contra o Bigold, só os do jogador
  ['X', 'O'].forEach((p) => {
    // ELO aproximado da partida (dos dois jogadores, inclusive o Bigold): só quando todos os lances já foram avaliados.
    const eloEl = document.getElementById('egElo' + p);
    if (eloEl){
      const elo = job.done ? eloOfEvals(job.evals, p) : null;
      eloEl.textContent = elo === null ? '' : t('end.elo', { n: elo });
    }
    const el = document.getElementById('egBadges' + p);
    if (!el) return;
    const key = job.sig + ':' + job.done + ':' + (hide === p);
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.textContent = '';
    el.className = 'eg-badges' + (hide === p ? ' ghost' : '') + (job.done ? '' : ' loading');
    if (hide === p) return;
    if (!job.done){
      el.innerHTML = '<span class="eg-dots"><i></i><i></i><i></i></span>';
      return;
    }
    endBadgePicks(endBadgeCounts(job, p)).forEach(([label, n]) => {
      const info = MOVE_EVAL_INFO[label];
      const box = document.createElement('span');
      box.className = 'eg-badge eg-b-' + label;
      box.title = t(info.labelKey);
      const ic = document.createElement('span');
      ic.className = 'eg-badge-ic';
      fillBadge(ic, info);
      ic.style.borderRadius = pencilBlob('eg' + p + label);
      const num = document.createElement('span');
      num.className = 'eg-badge-n';
      num.textContent = String(n);
      const name = document.createElement('span');
      name.className = 'eg-badge-name';
      name.textContent = t('egbadge.' + label);
      box.append(ic, num, name);
      el.appendChild(box);
    });
  });
}
