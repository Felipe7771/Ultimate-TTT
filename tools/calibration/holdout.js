const fs = require('fs'); const { classifyF } = require('./classify.js'); const A = require('./load.js');
const REF = Object.assign({}, A.EVAL_CFG);
const D = { a: JSON.parse(fs.readFileSync('data_101.json')), b: JSON.parse(fs.readFileSync('data_202.json')) };
const CL = ['terrible', 'bad', 'neutral', 'safe', 'equal', 'good', 'brilliant'];
function metrics(data, cfg){
  const conf = {}; CL.forEach((a) => { conf[a] = {}; CL.forEach((b) => conf[a][b] = 0); }); let n = 0, ag = 0;
  data.forEach((P) => { const key = new Map(P.or.map((x, i) => [x.q * 9 + x.c, i]));
    P.sh.forEach((x, i) => { const tr = classifyF(P, P.or, key.get(x.q * 9 + x.c), REF), lab = classifyF(P, P.sh, i, cfg); conf[tr][lab]++; n++; if (tr === lab) ag++; }); });
  const f1 = (set) => { let tp = 0, fp = 0, fn = 0; CL.forEach((t) => CL.forEach((l) => { const a = set.includes(t), b = set.includes(l), c = conf[t][l]; if (a && b) tp += c; else if (!a && b) fp += c; else if (a && !b) fn += c; }));
    const p = tp / Math.max(1, tp + fp), r = tp / Math.max(1, tp + fn); return { p, r, f: 2 * p * r / Math.max(1e-9, p + r), n: tp + fn }; };
  const m = { agree: ag / n, err: f1(['terrible']), flag: f1(['terrible', 'bad']), bri: f1(['brilliant']), top: f1(['good', 'brilliant']) };
  m.score = (m.agree + m.err.f + m.flag.f + m.bri.f + m.top.f) / 5; return m;
}
const grid = { impreciseLoss: [0.25, 0.28, 0.3, 0.32, 0.35, 0.4], errorLoss: [0.75, 0.9, 1.0, 1.1], brilliantGap: [1, 1.25, 1.5, 2], greatGain: [0.75, 1.0] };
const keys = Object.keys(grid), all = [];
(function rec(i, cfg){ if (i === keys.length){ all.push(Object.assign({}, cfg)); return; } grid[keys[i]].forEach((v) => rec(i + 1, Object.assign({}, cfg, { [keys[i]]: v }))); })(0, Object.assign({}, REF));
const pct = (x) => (100 * x).toFixed(1);
for (const [trainK, testK] of [['a', 'b'], ['b', 'a']]){
  const ranked = all.map((c) => ({ c, m: metrics(D[trainK], c) })).sort((x, y) => y.m.score - x.m.score);
  const best = ranked[0], pick = (x) => keys.map((k) => k + '=' + x.c[k]).join(' ');
  const tb = metrics(D[testK], best.c), tr = metrics(D[testK], REF);
  console.log(`calibra em ${trainK} → confere em ${testK}`);
  console.log('  escolhida :', pick(best));
  console.log(`  na conferência: atual acordo ${pct(tr.agree)}% nota ${tr.score.toFixed(4)} | escolhida acordo ${pct(tb.agree)}% nota ${tb.score.toFixed(4)} | brilhante P ${pct(tb.bri.p)} R ${pct(tb.bri.r)} (n=${tb.bri.n}) | erro P ${pct(tb.err.p)} R ${pct(tb.err.r)}`);
}
// candidata final: mexe só no que se repete nas duas metades
const cand = Object.assign({}, REF, { impreciseLoss: 0.3, brilliantGap: 1.0 });
const candB = Object.assign({}, REF, { impreciseLoss: 0.3 });
for (const [nm, c] of [['impreciseLoss=0.3', candB], ['impreciseLoss=0.3 + brilliantGap=1.5', cand]]){
  const all2 = D.a.concat(D.b), m = metrics(all2, c), r = metrics(all2, REF);
  console.log(`${nm}: acordo ${pct(r.agree)}% → ${pct(m.agree)}% | nota ${r.score.toFixed(4)} → ${m.score.toFixed(4)} | erro+imprec P ${pct(r.flag.p)}→${pct(m.flag.p)} R ${pct(r.flag.r)}→${pct(m.flag.r)} | brilhante P ${pct(r.bri.p)}→${pct(m.bri.p)} R ${pct(r.bri.r)}→${pct(m.bri.r)}`);
}
