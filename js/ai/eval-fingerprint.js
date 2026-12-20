/*
 * Impressão digital do código do avaliador: texto das funções (e das constantes) que o Worker embutido usa.
 * A página e o Worker calculam a mesma coisa; se não baterem, o pacote embutido está desatualizado e é descartado
 * (ver eval-service.js). Quem sabe a lista de funções é o pacote (EVAL_WORKER_FP_NAMES, gerado por tools/build-worker.js).
 * Roda na página e no Worker. Depende de: nada.
 */
function evalFingerprint(){
  const g = typeof self !== 'undefined' ? self : window;
  const names = typeof EVAL_WORKER_FP_NAMES !== 'undefined' ? EVAL_WORKER_FP_NAMES : [];
  let s = '';
  for (let i = 0; i < names.length; i++){
    const f = g[names[i]];
    s += names[i] + '=' + (typeof f === 'function' ? Function.prototype.toString.call(f) : '?') + ';';
  }
  s += JSON.stringify(typeof EVAL_CFG !== 'undefined' ? EVAL_CFG : null);
  s += JSON.stringify(typeof WIN_LINES !== 'undefined' ? WIN_LINES : null);
  s += String(typeof BOT_TIE_MARGIN !== 'undefined' ? BOT_TIE_MARGIN : '');
  s = s.replace(/\r\n?/g, '\n');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16) + ':' + s.length;
}
