/*
 * ELO aproximado de uma partida (0–3000): quanto o jogador foi bom NAQUELA partida (não é um ranking).
 * Mede a perda média por lance (quanto o lance escolhido ficou abaixo do melhor segundo o avaliador, lances forçados
 * fora, cada perda limitada a ELO_LOSS_CAP) e converte pela tabela ELO_CALIB.
 * A tabela vem de simulações do Bigold contra ele mesmo em cada ELO (tools/calibrate-elo.js): "o Bigold de ELO n
 * joga, em média, com perda L(n)". O jogador que joga com perda L na partida recebe o ELO n tal que L(n) = L.
 * Sem DOM. Depende de: nada (a página lê ev.dbg.loss das notas da revisão).
 */
const ELO_LOSS_CAP = 2.5;
// [elo, perda média por lance] — simulada por tools/calibrate-elo.js (13 níveis × 8 partidas, ~560 lances cada) e
// suavizada por uma parábola (os pontos medidos oscilam ±0,03); não editar à mão.
const ELO_CALIB = [[0,0.4343],[250,0.3968],[500,0.3599],[750,0.3235],[1000,0.2878],[1250,0.2527],[1500,0.2183],[1750,0.1844],[2000,0.1511],[2250,0.1185],[2500,0.0864],[2750,0.055],[3000,0.0241]];

// Perda do lance (nota "ev" = { label, dbg }); null quando o lance não conta (forçado, sem nota).
function eloMoveLoss(ev){
  if (!ev || !ev.label || ev.label === 'forced' || !ev.dbg || typeof ev.dbg.loss !== 'number') return null;
  return Math.min(ELO_LOSS_CAP, Math.max(0, ev.dbg.loss));
}

// Perda média -> ELO (interpolação na tabela; fora dela, 0 ou 3000).
function eloFromMeanLoss(L){
  const t = ELO_CALIB;
  if (L >= t[0][1]) return t[0][0];
  if (L <= t[t.length - 1][1]) return t[t.length - 1][0];
  for (let i = 1; i < t.length; i++){
    if (L >= t[i][1]){
      const [e0, l0] = t[i - 1], [e1, l1] = t[i];
      return e0 + (e1 - e0) * (l0 - L) / (l0 - l1);
    }
  }
  return t[t.length - 1][0];
}

// Lista de notas dos lances de um jogador -> ELO arredondado de 10 em 10 (null se ele não teve lance avaliável).
function eloOfEvals(evals, player){
  let sum = 0, n = 0;
  evals.forEach((ev) => {
    if (!ev || ev.player !== player) return;
    const l = eloMoveLoss(ev);
    if (l === null) return;
    sum += l; n++;
  });
  if (!n) return null;
  return Math.round(eloFromMeanLoss(sum / n) / 10) * 10;
}
