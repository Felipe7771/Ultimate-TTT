#!/usr/bin/env node
/*
 * Calibração do ELO: o Bigold de cada ELO joga contra ele mesmo; mede-se a perda média por lance (a mesma que a página
 * usa na revisão: dbg.loss de evaluateMove, sem lances forçados, cada perda limitada a ELO_LOSS_CAP).
 *   node tools/calibrate-elo.js [partidasPorNivel=12] [--write]
 * Sem --write só imprime a tabela; com --write grava ELO_CALIB em js/ai/elo.js.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');
const root = path.join(__dirname, '..', 'js');
const LEVELS = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000];

function loadContext(){
  const ctx = { console, Math };
  vm.createContext(ctx);
  ['core/constants.js', 'core/rules.js', 'ai/evaluator.js', 'ai/bot-engine.js', 'ai/elo.js'].forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  });
  return ctx;
}

// Uma partida inteira do Bigold(elo) contra ele mesmo. Devolve as perdas (já limitadas) de todos os lances que contam.
function playGame(ctx, elo, seed){
  ctx.__elo = elo;
  // Math.random determinístico por partida
  let s = seed >>> 0;
  ctx.Math = Object.create(Math);
  ctx.Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return vm.runInContext(`(() => {
    const st = emptyGameState(0), losses = [];
    let guard = 0;
    while (!st.gameOver && guard++ < 200){
      const player = st.currentPlayer;
      const mv = chooseBotMove(st, __elo);
      if (!mv) break;
      const before = cloneGameState(st);
      applyMove(st, mv[0], mv[1], player);
      const dbg = {};
      const label = evaluateMove(before, cloneGameState(st), mv[0], mv[1], player, dbg, {});
      const l = eloMoveLoss({ label, dbg });
      if (l !== null) losses.push(l);
    }
    return losses;
  })()`, ctx);
}

if (process.argv[2] === '--worker'){
  const ctx = loadContext();
  const games = Number(process.argv[3]);
  process.argv.slice(4).forEach((e) => {
    const elo = Number(e);
    let sum = 0, n = 0, g = 0;
    for (let i = 0; i < games; i++){
      const L = playGame(ctx, elo, 1000 * elo + i + 1);
      L.forEach((x) => { sum += x; n++; });
      g++;
    }
    console.log(JSON.stringify({ elo, sum, n, games: g }));
  });
} else {
  const games = Number(process.argv.find((a, i) => i >= 2 && /^\d+$/.test(a)) || 12);
  const write = process.argv.includes('--write');
  const cpus = Math.max(1, require('os').cpus().length);
  const buckets = Array.from({ length: cpus }, () => []);
  LEVELS.forEach((e, i) => buckets[i % cpus].push(e));
  const results = [];
  let pending = 0;
  buckets.filter((b) => b.length).forEach((b) => {
    pending++;
    const child = spawn(process.execPath, [__filename, '--worker', String(games)].concat(b.map(String)), { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    child.stdout.on('data', (d) => { buf += d; });
    child.on('close', () => {
      buf.trim().split('\n').filter(Boolean).forEach((l) => results.push(JSON.parse(l)));
      if (--pending === 0) finish();
    });
  });
  function finish(){
    results.sort((a, b) => a.elo - b.elo);
    let table = results.map((r) => [r.elo, r.sum / r.n]);
    table.forEach((r, i) => console.log('ELO ' + r[0] + '  perda média ' + r[1].toFixed(4) + '  (' + results[i].n + ' lances, ' + results[i].games + ' partidas)'));
    // a perda tem de cair com o ELO: força monotonia (média móvel de pares violadores, PAV)
    const w = results.map((r) => r.n), v = table.map((r) => r[1]);
    const blocks = v.map((x, i) => ({ s: x * w[i], w: w[i], from: i, to: i }));
    const out = [];
    blocks.forEach((b) => {
      out.push(b);
      while (out.length > 1 && out[out.length - 2].s / out[out.length - 2].w < out[out.length - 1].s / out[out.length - 1].w){
        const y = out.pop(), x = out.pop();
        out.push({ s: x.s + y.s, w: x.w + y.w, from: x.from, to: y.to });
      }
    });
    const mono = [];
    out.forEach((b) => { for (let i = b.from; i <= b.to; i++) mono[i] = b.s / b.w; });
    table = table.map((r, i) => [r[0], Number(mono[i].toFixed(4))]);
    const text = 'const ELO_CALIB = ' + JSON.stringify(table).replace(/\],\[/g, '],[') + ';';
    console.log(text);
    if (write){
      const f = path.join(root, 'ai', 'elo.js');
      let s = fs.readFileSync(f, 'utf8');
      s = s.replace(/const ELO_CALIB = .*;/, text);
      fs.writeFileSync(f, s);
      console.log('gravado em js/ai/elo.js');
    }
  }
}
