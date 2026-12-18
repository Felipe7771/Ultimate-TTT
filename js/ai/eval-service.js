/*
 * Serviço do avaliador: manda as buscas pesadas para o Worker (js/ai/eval-worker.js), uma de cada vez,
 * com fila por prioridade e cancelamento por etiqueta. Se o navegador não puder criar o Worker
 * (por exemplo, página aberta direto do disco), roda a mesma busca na thread da página, em fatias.
 * Depende de: evaluator.js, bot-engine.js
 *
 * evalRun(tipo, dados, prioridade, etiqueta) -> Promise do resultado.
 *   tipos: 'bar' (barra de vantagem), 'move' (nota do lance), 'bot' (jogada do Bigold)
 *   prioridade: menor vai primeiro (0 bot, 1 lance e barra da partida, 2 julgamento final, 3 revisão)
 * evalCancelTag(etiqueta): descarta o que ainda está na fila e ignora o que estiver rodando.
 * Uma tarefa cancelada nunca resolve a Promise (ninguém espera por ela).
 */
const EVAL_WORKER_URL = 'js/ai/eval-worker.js';
const EVAL_LOCAL_TASKS = {
  bar: (p) => advantageValue(p.state, true),
  move: (p) => {
    const dbg = {};
    const label = evaluateMove(p.before, p.after, p.q, p.c, p.player, dbg, p.opts);
    if (!p.keepPre) delete dbg.pre;
    return { label, dbg };
  },
  bot: (p) => chooseBotMove(p.state)
};

let evalWorker = null;
let evalWorkerFailed = false;
let evalBusy = null;      // tarefa em andamento
let evalQueue = [];
let evalNextId = 1;

function evalEnsureWorker(){
  if (evalWorker || evalWorkerFailed) return evalWorker;
  try {
    evalWorker = new Worker(EVAL_WORKER_URL);
    evalWorker.onmessage = (e) => {
      const task = evalBusy;
      if (!task || task.id !== e.data.id) return;
      evalBusy = null;
      if (!task.cancelled && !e.data.ok){ evalRunLocal(task); return; } // erro dentro do Worker: tenta na página
      if (!task.cancelled) task.resolve(e.data.result);
      evalPump();
    };
    evalWorker.onerror = () => {
      // Worker indisponível (bloqueado ou arquivo não achado): daqui em diante tudo roda na página.
      evalWorkerFailed = true;
      try { evalWorker.terminate(); } catch (err) { /* nada */ }
      evalWorker = null;
      const task = evalBusy;
      evalBusy = null;
      if (task && !task.cancelled){ evalRunLocal(task); return; }
      evalPump();
    };
  } catch (err){
    evalWorkerFailed = true;
    evalWorker = null;
  }
  return evalWorker;
}

function evalRunLocal(task){
  evalBusy = task;
  setTimeout(() => {
    let result, error = null;
    if (!task.cancelled){
      try { result = EVAL_LOCAL_TASKS[task.type](task.payload); } catch (err){ error = err; }
    }
    if (evalBusy === task) evalBusy = null;
    if (!task.cancelled){ if (error) task.reject(error); else task.resolve(result); }
    evalPump();
  }, 0);
}

function evalPump(){
  if (evalBusy) return;
  evalQueue = evalQueue.filter((x) => !x.cancelled);
  if (!evalQueue.length) return;
  let pick = 0; // menor prioridade primeiro; em empate, a mais antiga
  evalQueue.forEach((x, i) => { if (x.priority < evalQueue[pick].priority) pick = i; });
  const task = evalQueue.splice(pick, 1)[0];
  if (evalEnsureWorker()){
    evalBusy = task;
    try { evalWorker.postMessage({ id: task.id, type: task.type, payload: task.payload }); }
    catch (err){ evalBusy = null; evalRunLocal(task); }
  } else {
    evalRunLocal(task);
  }
}

function evalRun(type, payload, priority, tag){
  return new Promise((resolve, reject) => {
    evalQueue.push({ id: evalNextId++, type, payload, priority: priority || 0, tag: tag || '', resolve, reject, cancelled: false });
    evalPump();
  });
}

function evalCancelTag(tag){
  evalQueue.forEach((x) => { if (x.tag === tag) x.cancelled = true; });
  if (evalBusy && evalBusy.tag === tag) evalBusy.cancelled = true;
  evalQueue = evalQueue.filter((x) => !x.cancelled);
}
