/*
 * Worker do avaliador: roda as buscas pesadas (nota do lance, barra de vantagem, jogada do Bigold)
 * fora da thread da página, para o navegador não travar. Sem DOM e sem textos (i18n): só números.
 * Carrega os mesmos arquivos que a página usa. Mensagens: { id, type, payload } -> { id, ok, result }.
 */
importScripts('../core/constants.js', '../core/rules.js', 'evaluator.js', 'bot-engine.js');

const EVAL_TASKS = {
  bar: (p) => advantageValue(p.state, true),
  move: (p) => {
    const dbg = {};
    const label = evaluateMove(p.before, p.after, p.q, p.c, p.player, dbg, p.opts);
    // A busca guardada (pre) só segue para a página quando a revisão vai explicar o lance.
    if (!p.keepPre) delete dbg.pre;
    return { label, dbg };
  },
  bot: (p) => chooseBotMove(p.state)
};

self.onmessage = (e) => {
  const { id, type, payload } = e.data;
  try {
    self.postMessage({ id, ok: true, result: EVAL_TASKS[type](payload) });
  } catch (err){
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
