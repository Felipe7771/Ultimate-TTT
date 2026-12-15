// Estudo dos quadrantes: percorre TODAS as configurações de um quadrante (X, O ou vazio em cada casa) e mostra
// quantas existem, quantas são equivalentes por rotação/reflexão e como se distribuem em ameaça/domínio.
// Uso: node tools/quadrants/study.js
const fs = require('fs');
const root = require('path').join(__dirname, '..', '..', 'js') + '/';
const files = ['core/constants.js', 'core/rules.js', 'ai/evaluator.js', 'ai/reasons.js'];
let src = 'const t = (k) => k;\n' + files.map((f) => fs.readFileSync(root + f, 'utf8')).join('\n;\n');
const E = new Function(src + '\n;return { quadrantProfile, quadrantLeader, WHY_CFG, WIN_LINES };')();

const ROT = [6, 3, 0, 7, 4, 1, 8, 5, 2], REF = [2, 1, 0, 5, 4, 3, 8, 7, 6];
const ap = (b, p) => p.map((i) => b[i]);
function canon(b){
  const forms = []; let c = b;
  for (let r = 0; r < 4; r++){ forms.push(c.join(''), ap(c, REF).join('')); c = ap(c, ROT); }
  return forms.sort()[0];
}
const hasLine = (b) => E.WIN_LINES.some((l) => b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]);

const all = [];
for (let n = 0; n < 19683; n++){
  const b = []; let k = n;
  for (let i = 0; i < 9; i++){ b.push([null, 'X', 'O'][k % 3]); k = Math.floor(k / 3); }
  all.push(b);
}
const live = all.filter((b) => !hasLine(b) && b.some((v) => v === null)); // incompleto e sem vencedor
const classes = new Map(live.map((b) => [canon(b.map((v) => v || '.')), b]));
const balanced = live.filter((b) => { const d = b.filter((v) => v === 'X').length - b.filter((v) => v === 'O').length; return d === 0 || d === 1; });
const balClasses = new Set(balanced.map((b) => canon(b.map((v) => v || '.'))));
console.log('incompletos e sem vencedor:', live.length, '| por simetria:', classes.size);
console.log('  só com X−O em {0,1} (jogo da velha comum):', balanced.length, '| por simetria:', balClasses.size);

// Distribuição por classe (uma por simetria): ameaça imediata e domínio
const tally = { semMarcas: 0, soX_ameaca: 0, soO_ameaca: 0, ambosAmeacam: 0, xDomina: 0, oDomina: 0, equilibrado: 0 };
const edges = [];
for (const b of classes.values()){
  const p = E.quadrantProfile(b), tx = p.threats.X > 0, to = p.threats.O > 0;
  if (tx && to) tally.ambosAmeacam++;
  else if (tx) tally.soX_ameaca++;
  else if (to) tally.soO_ameaca++;
  else {
    edges.push(Math.abs(p.edge));
    const l = E.quadrantLeader(p);
    if (l === 'X') tally.xDomina++; else if (l === 'O') tally.oDomina++; else tally.equilibrado++;
  }
}
console.log('classes por situação (leadMin =', E.WHY_CFG.leadMin + '):', tally);
edges.sort((a, b) => a - b);
const q = (f) => edges[Math.floor(edges.length * f)].toFixed(2);
console.log('|vantagem| entre as classes sem ameaça: mediana', q(0.5), '| p75', q(0.75), '| p90', q(0.9), '| máx', edges[edges.length - 1].toFixed(2));
