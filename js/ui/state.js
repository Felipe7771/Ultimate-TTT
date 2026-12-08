/*
 * Estado compartilhado de interface (sem regras): Impostor armado, flash de tática,
 * último render e nota da última jogada.
 */

// Modo Caos — estado só de interface: "próxima jogada
// é impostora" (reseta a cada tentativa de jogada), quadrantes cujo flash de
// tática já tocou (null = ainda não semeado, não dispara flash no 1º render)
// e o último render, pra o botão poder redesenhar sem esperar um snapshot.
let impostorArmed = false;
let chaosFlashSeen = null;
let lastRendered = null;

// Nota de avaliação da ÚLTIMA jogada que EU fiz (local, nunca
// sincronizado). Some assim que o adversário joga de novo — só a mais
// recente fica visível por vez, pra não empilhar informação na tela.
// { index, label, justSet } | null — "justSet" controla se a animação de
// entrada ainda precisa tocar nesta renderização.
let lastMoveEval = null;
let lastMoveEvalCellsCount = 0;
