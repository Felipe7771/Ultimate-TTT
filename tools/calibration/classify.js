// Reclassificação offline: mesma lógica de classifyCandidate, mas sobre os números guardados.
function classifyF(P, list, i, cfg){
  const me = list[i], sg = P.player === 'X' ? 1 : -1;
  let best = -Infinity, maxOther = -Infinity, bestAltTs = -Infinity, bestAltNet = -Infinity, anyOtherNotFree = false;
  const vals = list.map((x) => x.val).sort((a, b) => a - b);
  for (let k = 0; k < list.length; k++){
    const x = list[k]; if (x.val > best) best = x.val;
    if (k === i) continue;
    if (x.val > maxOther) maxOther = x.val;
    if (x.ts > bestAltTs) bestAltTs = x.ts;
    if (x.net > bestAltNet) bestAltNet = x.net;
    if (!x.over && !x.free) anyOtherNotFree = true;
  }
  const median = vals[Math.floor(vals.length / 2)];
  const loss = best - me.val, gain = me.val - median, gap = me.val - maxOther;
  const tacError = me.tac !== null && me.tac < 0 && (bestAltTs - me.ts) >= 1 &&
    (cfg.tacMode === 'immediate' || (bestAltNet - me.net) >= 1);
  const gaveFree = !me.over && me.free && anyOtherNotFree;
  let fell = false;
  if (me.val < -cfg.endBonus / 2) fell = P.beforeDecided !== -sg;
  let label = 'neutral';
  const won = me.wg && !P.wgBefore;
  if (won && gap >= cfg.guaranteeGap) label = 'brilliant';
  else if (loss >= cfg.errorLoss || tacError || fell) label = 'terrible';
  else if (loss >= cfg.impreciseLoss || gaveFree) label = 'bad';
  else if (me.net >= cfg.brilliantNet && gap >= cfg.brilliantGap) label = 'brilliant';
  else if ((me.tac !== null && me.tac > 0) || gain >= cfg.greatGain) label = 'good';
  else if (me.tac !== null && me.tac === 0) label = 'equal';
  else if (me.blk) label = 'safe';
  return label;
}
module.exports = { classifyF };
