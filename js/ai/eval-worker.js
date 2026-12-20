/*
 * Worker do avaliador (versão "de arquivo"): roda as buscas pesadas fora da thread da página, para o navegador
 * não travar. Só funciona com a página servida por http/https; com a página aberta do disco (file://) o navegador
 * bloqueia esse arquivo e a página usa o pacote embutido (eval-worker-bundle.js), que tem o mesmo conteúdo.
 * Carrega os mesmos arquivos que a página usa.
 */
importScripts('../core/constants.js', '../core/rules.js', 'evaluator.js', 'bot-engine.js', 'eval-worker-tasks.js');
