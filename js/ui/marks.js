/*
 * Marcações visuais (anéis e setas) sobre o tabuleiro: botão direito, Ctrl e Alt.
 * Depende de: elements.js
 */

// >>> MARCAÇÕES v1 (fonte: marcas.js)
// ---------------------------------------------------------------------
// Marcações visuais (estilo Lichess) — só locais, nunca sincronizadas.
// Botão direito: clique = anel verde na casa; arrastar = seta verde da casa
// de origem até a casa mais próxima do mouse (as 81 casas pequenas).
// Repetir a mesma marca remove. Clique esquerdo em qualquer lugar apaga
// tudo (e a jogada, se houver, continua normal). As marcações ficam num
// SVG por cima do tabuleiro, sem bloquear cliques, e sobrevivem aos
// redesenhos do tabuleiro (guardam só o índice q*9+c das casas).
// ---------------------------------------------------------------------
// Botão direito = verde; Ctrl + direito = azul; Alt + direito = vermelho.
const MARK_COLORS = { green: '#2f8f3a', blue: '#1f5fd0', red: '#d62323', cyan: '#00b4d8' };
let autoMarks = null; // marcas calculadas da revisão: { rings, arrows }; o clique não apaga
const marks = { rings: [], arrows: [] }; // rings: [{i, color}]; arrows: [{from, to, color}]
let markDrag = null;                     // { from, to, color, centers } enquanto arrasta
let markUsedAlt = false;
let markLastUp = 0;
const markSvgNS = 'http://www.w3.org/2000/svg';
const markSvg = document.createElementNS(markSvgNS, 'svg');
markSvg.setAttribute('class', 'marks-layer');
boardWrap.insertBefore(markSvg, document.getElementById('endgame'));

// Centro (relativo ao boardWrap) e tamanho de cada uma das 81 casas.
function markCenters(){
  const wr = boardWrap.getBoundingClientRect();
  const out = [];
  for (let q = 0; q < NUM_Q; q++){
    const qEl = boardEl.children[q];
    for (let c = 0; c < 9; c++){
      const cEl = qEl && qEl.children[c];
      if (!cEl) return null;
      const r = cEl.getBoundingClientRect();
      out.push({ x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, s: r.width });
    }
  }
  return out;
}

function markNearest(centers, px, py){
  let best = 0, bestD = Infinity;
  for (let i = 0; i < centers.length; i++){
    const dx = centers[i].x - px, dy = centers[i].y - py;
    const d = dx * dx + dy * dy;
    if (d < bestD){ bestD = d; best = i; }
  }
  return best;
}

function markSvgEl(name, attrs, parent){
  const el = document.createElementNS(markSvgNS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent.appendChild(el);
  return el;
}

// edge (opcional): contorno por baixo do anel, para cores claras/escuras (par branco × preto) não sumirem no fundo.
function drawMarkRing(ctr, color, opacity, dashed, outer, edge){
  [edge ? [edge, 0.2] : null, [MARK_COLORS[color] || color, 0.09]].forEach((layer) => {
    if (!layer) return;
    const ring = markSvgEl('circle', {
      cx: ctr.x, cy: ctr.y, r: ctr.s * (outer ? 0.54 : 0.4), fill: 'none',
      stroke: layer[0], 'stroke-width': ctr.s * layer[1], opacity: opacity
    }, markSvg);
    if (dashed) ring.setAttribute('stroke-dasharray', (ctr.s * 0.17) + ' ' + (ctr.s * 0.14));
  });
}

// Quadrante pintado (explicações da revisão): danger = alerta, good = favorável, soft = só destaque.
const MARK_PAINT = { danger: '#e8a317', good: '#2f8f3a', soft: '#8a8478' };
function drawMarkPaint(m){
  const qEl = boardEl.children[m.q];
  if (!qEl) return;
  const wr = boardWrap.getBoundingClientRect(), r = qEl.getBoundingClientRect();
  const col = MARK_PAINT[m.kind] || MARK_PAINT.soft;
  markSvgEl('rect', {
    x: r.left - wr.left + 1, y: r.top - wr.top + 1, width: r.width - 2, height: r.height - 2, rx: 4,
    fill: col, 'fill-opacity': m.kind === 'soft' ? 0.14 : 0.24, stroke: col, 'stroke-opacity': 0.75,
    'stroke-width': Math.max(2, r.width * 0.015)
  }, markSvg);
}

function drawMarkArrow(a, b, color, opacity){
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len;
  const s = a.s;
  const width = s * 0.16, headLen = s * 0.42, headWidth = s * 0.5;
  const tipX = b.x - ux * s * 0.1, tipY = b.y - uy * s * 0.1;
  const baseX = tipX - ux * headLen, baseY = tipY - uy * headLen;
  const g = markSvgEl('g', { opacity: opacity }, markSvg);
  markSvgEl('line', {
    x1: a.x + ux * s * 0.18, y1: a.y + uy * s * 0.18, x2: baseX + ux * 1, y2: baseY + uy * 1,
    stroke: MARK_COLORS[color] || color, 'stroke-width': width, 'stroke-linecap': 'butt'
  }, g);
  const px = -uy * headWidth / 2, py = ux * headWidth / 2;
  markSvgEl('polygon', {
    points: tipX + ',' + tipY + ' ' + (baseX + px) + ',' + (baseY + py) + ' ' + (baseX - px) + ',' + (baseY - py),
    fill: MARK_COLORS[color] || color
  }, g);
}

function drawMarks(){
  while (markSvg.firstChild) markSvg.removeChild(markSvg.firstChild);
  if (!autoMarks && !marks.rings.length && !marks.arrows.length && !markDrag) return;
  const wr = boardWrap.getBoundingClientRect();
  markSvg.setAttribute('viewBox', '0 0 ' + wr.width + ' ' + wr.height);
  const ctr = (markDrag && markDrag.centers) || markCenters();
  if (!ctr) return;
  if (autoMarks){
    (autoMarks.paints || []).forEach(drawMarkPaint);
    autoMarks.arrows.forEach((m) => drawMarkArrow(ctr[m.from], ctr[m.to], 'green', 0.6));
    // anéis automáticos: vermelho/azul = X/O, então acompanham as cores escolhidas no painel de personalização
    const cs = getComputedStyle(document.documentElement);
    const playerColor = (c) => (c === 'red' ? cs.getPropertyValue('--x-color').trim() : c === 'blue' ? cs.getPropertyValue('--o-color').trim() : c) || c;
    const edgeOf = (c) => (c === 'red' ? cs.getPropertyValue('--x-edge').trim() : c === 'blue' ? cs.getPropertyValue('--o-edge').trim() : '');
    autoMarks.rings.forEach((m) => drawMarkRing(ctr[m.i], playerColor(m.color), 0.95, m.dashed, m.outer, edgeOf(m.color)));
  }
  marks.arrows.forEach((m) => drawMarkArrow(ctr[m.from], ctr[m.to], m.color, 0.8));
  marks.rings.forEach((m) => drawMarkRing(ctr[m.i], m.color, 0.85));
  if (markDrag){
    if (markDrag.from === markDrag.to) drawMarkRing(ctr[markDrag.from], markDrag.color, 0.5);
    else drawMarkArrow(ctr[markDrag.from], ctr[markDrag.to], markDrag.color, 0.55);
  }
}

// Repetir na mesma cor remove; em outra cor, troca a cor.
function toggleMark(list, same, mark){
  const k = list.findIndex(same);
  if (k < 0) list.push(mark);
  else if (list[k].color === mark.color) list.splice(k, 1);
  else list[k] = mark;
}
function toggleMarkRing(i, color){
  toggleMark(marks.rings, (m) => m.i === i, { i, color });
}
function toggleMarkArrow(from, to, color){
  toggleMark(marks.arrows, (m) => m.from === from && m.to === to, { from, to, color });
}

function clearMarks(){
  if (!marks.rings.length && !marks.arrows.length && !markDrag) return;
  marks.rings = [];
  marks.arrows = [];
  markDrag = null;
  drawMarks();
}

boardWrap.addEventListener('contextmenu', (e) => e.preventDefault());
// No Windows o menu abre ao SOLTAR o botão direito; se a seta terminou
// fora do tabuleiro, ainda assim não deve abrir o menu do navegador.
window.addEventListener('contextmenu', (e) => {
  if (markDrag || performance.now() - markLastUp < 400) e.preventDefault();
});

boardWrap.addEventListener('mousedown', (e) => {
  if (e.button !== 2) return;
  if (e.target.closest && e.target.closest('#endgame.show')) return;
  const centers = markCenters();
  if (!centers) return;
  const wr = boardWrap.getBoundingClientRect();
  const i = markNearest(centers, e.clientX - wr.left, e.clientY - wr.top);
  // A cor é a da tecla segurada no momento em que o botão é pressionado.
  const color = e.ctrlKey ? 'blue' : e.altKey ? 'red' : 'green';
  if (e.altKey) markUsedAlt = true;
  markDrag = { from: i, to: i, color, centers: centers };
  e.preventDefault();
  drawMarks();
});

window.addEventListener('mousemove', (e) => {
  if (!markDrag) return;
  if (!(e.buttons & 2)){ markDrag = null; drawMarks(); return; } // soltou fora da janela
  const wr = boardWrap.getBoundingClientRect();
  const i = markNearest(markDrag.centers, e.clientX - wr.left, e.clientY - wr.top);
  if (i !== markDrag.to){ markDrag.to = i; drawMarks(); }
});

window.addEventListener('mouseup', (e) => {
  if (e.button !== 2 || !markDrag) return;
  markLastUp = performance.now();
  const { from, to, color } = markDrag;
  markDrag = null;
  if (from === to) toggleMarkRing(from, color); else toggleMarkArrow(from, to, color);
  drawMarks();
});

// Soltar o Alt depois de marcar não deve levar o foco ao menu do navegador.
window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt' && markUsedAlt){ e.preventDefault(); markUsedAlt = false; }
});

// Clique esquerdo em qualquer lugar apaga tudo (fase de captura: roda
// antes do clique da casa, que segue normalmente e faz a jogada).
document.addEventListener('mousedown', (e) => { if (e.button === 0) clearMarks(); }, true);

if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => drawMarks()).observe(boardWrap);
window.addEventListener('resize', drawMarks);
// <<< MARCAÇÕES v1
