/*
 * Tarefas do Worker do avaliador: nota do lance, barra de vantagem e jogada do Bigold.
 * Sem DOM e sem textos (i18n): só números. Mensagens: { id, type, payload } -> { id, ok, result }.
 * Carregado por eval-worker.js (importScripts) e copiado para o pacote embutido (tools/build-worker.js).
 * Depende de: constants.js, rules.js, evaluator.js, bot-engine.js (e eval-fingerprint.js, só no pacote embutido)
 */
const EVAL_TASKS = {
  bar: (p) => advantageValue(p.state, true),
  move: (p) => {
    const dbg = {};
    const label = evaluateMove(p.before, p.after, p.q, p.c, p.player, dbg, p.opts);
    // A busca guardada (pre) só segue para a página quando a revisão vai explicar o lance.
    if (!p.keepPre) delete dbg.pre;
    return { label, dbg };
  },
  bot: (p) => chooseBotMove(p.state, p.elo)
};

self.onmessage = (e) => {
  const { id, type, payload } = e.data;
  try {
    self.postMessage({ id, ok: true, result: EVAL_TASKS[type](payload) });
  } catch (err){
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};

// Só o pacote embutido define a lista de funções; ele avisa a página com a impressão digital do código.
if (typeof EVAL_WORKER_FP_NAMES !== 'undefined') self.postMessage({ ready: true, fp: evalFingerprint() });
