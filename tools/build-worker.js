#!/usr/bin/env node
/*
 * Gera js/ai/eval-worker-bundle.js: o código do Worker do avaliador embutido num texto, para o Worker funcionar também
 * com a página aberta direto do disco (file://). Refazer SEMPRE que mexer em constants.js, rules.js, evaluator.js,
 * bot-engine.js, eval-fingerprint.js ou eval-worker-tasks.js:
 *     node tools/build-worker.js          (gera)
 *     node tools/build-worker.js --check  (só confere se o arquivo gerado está em dia; sai com erro se não estiver)
 * Se esquecer, nada quebra: a página detecta que o pacote está velho e usa o Worker de arquivo (ou a própria página).
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'js');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n?/g, '\n');
const SOURCES = ['core/constants.js', 'core/rules.js', 'ai/evaluator.js', 'ai/bot-engine.js', 'ai/eval-fingerprint.js', 'ai/eval-worker-tasks.js'];

// Funções declaradas no topo dos arquivos que o Worker carrega: entram na impressão digital.
const names = [];
['core/constants.js', 'core/rules.js', 'ai/evaluator.js', 'ai/bot-engine.js'].forEach((f) => {
  for (const m of read(f).matchAll(/^function\s+([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
});

const namesDecl = 'const EVAL_WORKER_FP_NAMES = ' + JSON.stringify(names) + ';';
const bundleSource = [namesDecl].concat(SOURCES.map((f) => '/* ---- ' + f + ' ---- */\n' + read(f))).join('\n');
const out =
  '/* GERADO por tools/build-worker.js — não editar à mão. Refazer com: node tools/build-worker.js */\n' +
  namesDecl + '\n' +
  'const EVAL_WORKER_BUNDLE = ' + JSON.stringify(bundleSource) + ';\n';

const target = path.join(root, 'ai', 'eval-worker-bundle.js');
if (process.argv.includes('--check')){
  const have = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (have !== out){ console.error('eval-worker-bundle.js está desatualizado: rode node tools/build-worker.js'); process.exit(1); }
  console.log('eval-worker-bundle.js em dia (' + names.length + ' funções na impressão digital)');
} else {
  fs.writeFileSync(target, out);
  console.log('gerado ' + path.relative(process.cwd(), target) + ' (' + Math.round(out.length / 1024) + ' KB, ' + names.length + ' funções)');
}
