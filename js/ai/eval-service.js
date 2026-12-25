/*
 * Serviço do avaliador: manda as buscas pesadas para um Worker, uma de cada vez, com fila por prioridade
 * e cancelamento por etiqueta. O Worker vem de, em ordem:
 *   1) o pacote embutido (js/ai/eval-worker-bundle.js, gerado por tools/build-worker.js) — funciona também com
 *      a página aberta direto do disco (file://), onde um Worker "de arquivo" é bloqueado pelo navegador;
 *   2) o arquivo js/ai/eval-worker.js (só com a página servida por http/https);
 *   3) a própria página, em fatias (último recurso).
 * O pacote embutido só é usado se for idêntico ao código da página (impressão digital das funções); se alguém
 * mexer no avaliador e esquecer de refazer o pacote, ele é descartado sozinho e cai no passo 2.
 * Depende de: evaluator.js, bot-engine.js, eval-fingerprint.js, eval-worker-bundle.js (opcional)
 *
 * evalRun(tipo, dados, prioridade, etiqueta) -> Promise do resultado.
 *   tipos: 'bar' (barra de vantagem), 'move' (nota do lance), 'bot' (jogada do Bigold)
 *   prioridade: menor vai primeiro (0 bot, 1 lance e barra da partida, 2 julgamento final, 3 revisão)
 * evalCancelTag(etiqueta): descarta o que ainda está na fila e para a busca em andamento daquela etiqueta
 *   (o Worker é encerrado, em vez de esperar uma busca que ninguém mais quer).
 * evalReset(): descarta TUDO (fila, busca em andamento, o próprio Worker e a memória dele).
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
  bot: (p) => chooseBotMove(p.state, p.elo)
};

let evalWorker = null;
let evalWorkerKind = '';          // 'bundle' | 'file' (de onde veio o Worker atual)
let evalWorkerUrl = null;         // endereço temporário do pacote embutido (liberado ao encerrar)
const evalKindDead = { bundle: false, file: false };  // origens que já falharam nesta página
let evalBusy = null;              // tarefa em andamento
let evalBusyLocal = false;        // a tarefa em andamento roda na página (não dá para interromper)
let evalQueue = [];
let evalNextId = 1;

function evalKillWorker(){
  if (evalWorker){
    const w = evalWorker;
    evalWorker = null;
    w.onmessage = null;
    w.onerror = null;
    try { w.terminate(); } catch (err) { /* nada */ }
  }
  if (evalWorkerUrl){
    try { URL.revokeObjectURL(evalWorkerUrl); } catch (err) { /* nada */ }
    evalWorkerUrl = null;
  }
  evalWorkerKind = '';
}

// Marca a origem como inutilizável e devolve a tarefa em andamento para o começo da fila.
function evalWorkerGaveUp(kind){
  evalKindDead[kind] = true;
  evalKillWorker();
  const task = evalBusy;
  evalBusy = null;
  if (task && !task.cancelled) evalQueue.unshift(task);
  evalPump();
}

function evalSpawn(kind){
  let w;
  if (kind === 'bundle'){
    if (typeof EVAL_WORKER_BUNDLE !== 'string' || typeof Blob === 'undefined' || !window.URL || !URL.createObjectURL) return null;
    evalWorkerUrl = URL.createObjectURL(new Blob([EVAL_WORKER_BUNDLE], { type: 'text/javascript' }));
    w = new Worker(evalWorkerUrl);
  } else {
    w = new Worker(EVAL_WORKER_URL);
  }
  evalWorker = w;
  evalWorkerKind = kind;
  w.onmessage = (e) => {
    const d = e.data;
    if (d && d.ready){
      // O pacote embutido avisa com a impressão digital do código dele; se não bater com o da página, não serve.
      if (kind === 'bundle' && d.fp !== evalFingerprint()) evalWorkerGaveUp('bundle');
      return;
    }
    const task = evalBusy;
    if (!task || task.id !== d.id) return;
    evalBusy = null;
    if (!task.cancelled && !d.ok){ evalRunLocal(task); return; } // erro dentro do Worker: tenta na página
    if (!task.cancelled) task.resolve(d.result);
    evalPump();
  };
  w.onerror = () => evalWorkerGaveUp(kind); // bloqueado ou arquivo não achado: tenta a próxima origem
  return w;
}

function evalEnsureWorker(){
  if (evalWorker) return evalWorker;
  for (const kind of ['bundle', 'file']){
    if (evalKindDead[kind]) continue;
    try {
      const w = evalSpawn(kind);
      if (w) return w;
      evalKindDead[kind] = true;
    } catch (err){
      evalKindDead[kind] = true;
      evalKillWorker();
    }
  }
  return null;
}

function evalRunLocal(task){
  evalBusy = task;
  evalBusyLocal = true;
  setTimeout(() => {
    let result, error = null;
    if (!task.cancelled){
      try { result = EVAL_LOCAL_TASKS[task.type](task.payload); } catch (err){ error = err; }
    }
    if (evalBusy === task){ evalBusy = null; evalBusyLocal = false; }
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
    evalBusyLocal = false;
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
  evalQueue = evalQueue.filter((x) => !x.cancelled);
  if (evalBusy && evalBusy.tag === tag){
    evalBusy.cancelled = true;
    if (!evalBusyLocal){
      // Busca no Worker que ninguém mais quer: encerra o Worker agora em vez de esperá-la terminar
      // (senão ela atrasa a próxima jogada do Bigold e gasta processador à toa).
      evalBusy = null;
      evalKillWorker();
      evalPump();
    }
  }
}

// Descarta tudo: fila, busca em andamento, o Worker e a memória dele (cache de perfis etc.).
function evalReset(){
  evalQueue.forEach((x) => { x.cancelled = true; });
  evalQueue = [];
  if (evalBusy) evalBusy.cancelled = true;
  evalBusy = null;
  evalBusyLocal = false;
  evalKillWorker();
}
