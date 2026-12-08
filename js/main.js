/*
 * Ponto de entrada: liga o relógio e mostra o menu. Carrega por último.
 */

applyStaticI18n();
setInterval(tickClocks, 200);
showScreen('menu');
