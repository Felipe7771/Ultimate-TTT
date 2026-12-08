const fs = require('fs'); const { classifyF } = require('./classify.js'); const A = require('./load.js');
const REF = Object.assign({}, A.EVAL_CFG);
const data = ['data_101.json', 'data_202.json'].flatMap((f) => JSON.parse(fs.readFileSync(f)));
const CLASSES = ['terrible', 'bad', 'neutral', 'safe', 'equal', 'good', 'brilliant'];
// rótulos de referência (busca funda, constantes atuais) — calculados uma vez
const truth = data.map((P) => P.or.map((_, i) => classifyF(P, P.or, i, REF)));
function evaluate(cfg, verbose){
  const conf = {}; CLASSES.forEach((a) => { conf[a] = {}; CLASSES.forEach((b) => conf[a][b] = 0); });
  let n = 0, agree = 0;
  data.forEach((P, pi) => {
    // casa a candidata rasa com a funda pela posição (q,c)
    const key = new Map(P.or.map((x, i) => [x.q * 9 + x.c, i]));
    P.sh.forEach((x, i) => {
      const lab = classifyF(P, P.sh, i, cfg), tr = truth[pi][key.get(x.q * 9 + x.c)];
      conf[tr][lab]++; n++; if (lab === tr) agree++;
    });
  });
  const stat = (cls) => { // precisão/recobrimento do rótulo raso contra a referência, para um conjunto de classes
    let tp = 0, fp = 0, fn = 0;
    CLASSES.forEach((tr) => CLASSES.forEach((lab) => {
      const a = cls.includes(tr), b = cls.includes(lab), c = conf[tr][lab];
      if (a && b) tp += c; else if (!a && b) fp += c; else if (a && !b) fn += c;
    }));
    const p = tp / Math.max(1, tp + fp), r = tp / Math.max(1, tp + fn);
    return { p, r, f1: 2 * p * r / Math.max(1e-9, p + r), n: tp + fn, flagged: tp + fp };
  };
  const out = { agree: agree / n, terrible: stat(['terrible']), flagged: stat(['terrible', 'bad']), brilliant: stat(['brilliant']), top: stat(['good', 'brilliant']), n, conf };
  return out;
}
const pct = (x) => (100 * x).toFixed(1) + '%';
function show(tag, r){
  console.log(`${tag.padEnd(10)} acordo ${pct(r.agree)} | erro P${pct(r.terrible.p)} R${pct(r.terrible.r)} | erro+imprec P${pct(r.flagged.p)} R${pct(r.flagged.r)} | brilhante P${pct(r.brilliant.p)} R${pct(r.brilliant.r)} (n=${r.brilliant.n}) | ótima+ P${pct(r.top.p)} R${pct(r.top.r)}`);
}
const base = evaluate(REF); show('atual', base);
// distribuição dos rótulos (rasa vs funda)
const dist = (rows) => { const d = {}; CLASSES.forEach((c) => d[c] = 0); rows.forEach((c) => d[c]++); const tot = rows.length; return CLASSES.map((c) => c + ' ' + pct(d[c] / tot)).join(' · '); };
const shLabels = data.flatMap((P) => P.sh.map((_, i) => classifyF(P, P.sh, i, REF)));
console.log('distribuição rasa :', dist(shLabels)); console.log('distribuição funda:', dist(truth.flat()));
console.log('matriz (linhas = referência funda, colunas = jogo):'); console.log(' '.repeat(10) + CLASSES.map((c) => c.slice(0, 6).padStart(7)).join(''));
CLASSES.forEach((a) => console.log(a.padEnd(10) + CLASSES.map((b) => String(base.conf[a][b]).padStart(7)).join('')));
if (process.argv[2] === 'grid'){
  const grid = { impreciseLoss: [0.15, 0.2, 0.25, 0.3, 0.4], errorLoss: [0.6, 0.75, 0.9, 1.1, 1.3], greatGain: [0.5, 0.75, 1, 1.25], brilliantNet: [1, 2, 3], brilliantGap: [0.5, 1, 1.5, 2], guaranteeGap: [0.25, 0.5, 1] };
  const keys = Object.keys(grid); const results = [];
  const rec = (i, cfg) => { if (i === keys.length){ const r = evaluate(cfg); results.push({ cfg: Object.assign({}, cfg), r }); return; }
    grid[keys[i]].forEach((v) => rec(i + 1, Object.assign({}, cfg, { [keys[i]]: v }))); };
  rec(0, Object.assign({}, REF));
  const score = (r) => (r.agree + r.terrible.f1 + r.flagged.f1 + r.brilliant.f1 + r.top.f1) / 5;
  results.sort((a, b) => score(b.r) - score(a.r));
  console.log('\nmelhores combinações (nota = média de acordo e F1 de erro, erro+imprecisão, brilhante, ótima+):');
  results.slice(0, 6).forEach((x, k) => { console.log('#' + (k + 1), 'nota', score(x.r).toFixed(4), JSON.stringify(Object.fromEntries(keys.map((kk) => [kk, x.cfg[kk]])))); show('  ', x.r); });
  console.log('atual nota', score(base).toFixed(4));
}
