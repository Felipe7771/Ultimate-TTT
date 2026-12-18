/*
 * Sons do jogo: abertura, lance, ponto no quadrante e fim de jogo.
 * Os arquivos ficam em audio/ (entrance.mp3, move.mp3, point.mp3, end.mp3). Se um arquivo não existir
 * ou o navegador bloquear o som, nada acontece: o jogo segue normalmente, só em silêncio.
 * Depende de: nada (quem dispara é modes/local.js).
 */

const SOUND_FILES = {
  entrance: 'audio/entrance.mp3', // abertura de jogo
  move: 'audio/move.mp3',         // lance
  point: 'audio/point.mp3',       // quadrante marcado
  end: 'audio/end.mp3'            // fim de jogo
};
const soundCache = {};

function loadSound(name){
  if (!soundCache[name]){
    const a = new Audio(SOUND_FILES[name]);
    a.preload = 'auto';
    soundCache[name] = a;
  }
  return soundCache[name];
}
Object.keys(SOUND_FILES).forEach((name) => { try { loadSound(name); } catch (e) { /* sem áudio */ } });

// Toca o som; se o mesmo já estiver tocando (lances seguidos), usa outra cópia já pronta (até 3 por som),
// em vez de criar um elemento de áudio novo a cada lance.
const SOUND_COPIES = 3;
const soundPool = {};
function playSound(name){
  try {
    const pool = soundPool[name] || (soundPool[name] = [loadSound(name)]);
    let a = pool.find((x) => x.paused || x.ended);
    if (!a){
      if (pool.length < SOUND_COPIES){ a = pool[0].cloneNode(); pool.push(a); }
      else a = pool[0]; // todas ocupadas: recomeça a mais antiga
    }
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(() => {}); // arquivo ausente ou som bloqueado: silêncio
  } catch (e) { /* sem áudio */ }
}
