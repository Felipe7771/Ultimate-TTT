/*
 * Traço de lápis: símbolos X e O em SVG e linhas de quadrante vencido, com leve irregularidade.
 * A irregularidade vem de um sorteio com semente (posição da casa / do quadrante + número da partida),
 * então o mesmo lance sempre sai com o mesmo desenho durante a partida (e na revisão dela), mesmo com o
 * tabuleiro redesenhado a cada jogada; já a cada partida nova o número muda e os desenhos mudam.
 * Puro desenho (não lê o estado do jogo). Depende de: nada.
 */

const PENCIL_NS = 'http://www.w3.org/2000/svg';
let pencilMaskId = 0;
// Número da partida: muda a cada partida (e a cada jogo da série); a revisão reaproveita o da partida revisada.
let pencilSalt = Math.floor(Math.random() * 1e9);
function pencilNewSalt(){ pencilUseSalt(Math.floor(Math.random() * 1e9)); }
function pencilUseSalt(s){ pencilSalt = s; pencilApplyBarShape(); }

function pencilHash(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// mulberry32: sorteio com semente, devolve função () => [0,1)
function pencilRng(seed){
  let a = (typeof seed === 'number' ? seed : pencilHash(String(seed))) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pencilSpan = (rnd, lo, hi) => lo + rnd() * (hi - lo);
const pencilFmt = (pts) => pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

// Traço que afina: trapézio de p1 a p2 com largura w1 no começo e w2 no fim; "bow" curva um pouco o meio.
function pencilStroke(p1, p2, w1, w2, bow){
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const mid = [(p1[0] + p2[0]) / 2 + nx * bow, (p1[1] + p2[1]) / 2 + ny * bow];
  const wm = (w1 + w2) / 2;
  const side = (k) => [
    [p1[0] + nx * k * w1 / 2, p1[1] + ny * k * w1 / 2],
    [mid[0] + nx * k * wm / 2, mid[1] + ny * k * wm / 2],
    [p2[0] + nx * k * w2 / 2, p2[1] + ny * k * w2 / 2]
  ];
  return side(1).concat(side(-1).reverse());
}

// Curva fechada suave passando perto dos pontos (quadráticas entre os pontos médios).
function pencilClosedPath(pts){
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
  let d = 'M' + f(mid(pts[0], pts[1]));
  for (let i = 1; i <= n; i++){
    d += 'Q' + f(pts[i % n]) + ' ' + f(mid(pts[i % n], pts[(i + 1) % n]));
  }
  return d + 'Z';
}

// Estilo dos ícones (painel de personalização): 'classic' = O e X; 'shapes' = quadrado (no lugar do O) e triângulo (no lugar do X).
// Cada estilo diz qual desenho vale para o O (primeiro nome do par) e para o X (segundo).
const PENCIL_ICON_STYLES = {
  classic: { O: 'circle', X: 'cross' },
  shapes: { O: 'square', X: 'triangle' },
  stars: { O: 'star', X: 'diamond' },
  dots: { O: 'dot', X: 'dash' }
};
function pencilIconStyle(){
  const v = document.documentElement.dataset.icons;
  return PENCIL_ICON_STYLES[v] ? v : 'classic';
}
function pencilShapeOf(kind, style){ return PENCIL_ICON_STYLES[style][kind === 'X' ? 'X' : 'O']; }
// Contorno vazado de polígono (quadrado/triângulo): o de dentro é o de fora encolhido em direção ao centro,
// com espessura que varia de canto a canto (traço de lápis).
function pencilHollowPolygon(rnd, corners, center, inradius, base, thick){
  const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
  const jit = (p, k) => [p[0] + pencilSpan(rnd, -k, k), p[1] + pencilSpan(rnd, -k, k)];
  const ph = rnd() * 6.28;
  const outer = corners.map((p) => jit(p, 2.4));
  const inner = corners.map((p, i) => {
    const t = base * (1 + thick * Math.sin(i * 1.9 + ph));
    const k = (inradius - t) / inradius;
    return jit([center[0] + (p[0] - center[0]) * k, center[1] + (p[1] - center[1]) * k], 1.2);
  });
  const path = (pts) => 'M' + pts.map(f).join('L') + 'Z';
  return path(outer) + path(inner);
}

// Símbolo do jogador "X" ou "O" (SVG 100x100, cor = currentColor); o desenho depende do estilo de ícones.
// seed: qualquer valor estável (ex.: índice da casa). style: opcional (pré-visualização); padrão = o escolhido.
function pencilSymbol(kind, seed, style){
  const shapeName = pencilShapeOf(kind, style || pencilIconStyle());
  const rnd = pencilRng(kind + ':' + seed + ':' + pencilSalt + (shapeName === 'cross' || shapeName === 'circle' ? '' : ':' + shapeName));
  const svg = document.createElementNS(PENCIL_NS, 'svg');
  svg.setAttribute('class', 'sym p-' + kind);
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const g = document.createElementNS(PENCIL_NS, 'g');
  g.setAttribute('transform', 'translate(' + pencilSpan(rnd, -2, 2).toFixed(1) + ' ' + pencilSpan(rnd, -2, 2).toFixed(1) +
    ') rotate(' + pencilSpan(rnd, -5, 5).toFixed(1) + ' 50 50)');
  const shape = document.createElementNS(PENCIL_NS, (shapeName === 'cross' || shapeName === 'star') ? 'g' : 'path');
  if (shapeName === 'cross'){
    const j = () => pencilSpan(rnd, -3.5, 3.5);
    [[[20, 20], [80, 80]], [[80, 20], [20, 80]]].forEach(([a, b], k) => {
      const flip = rnd() < 0.5;
      const w1 = pencilSpan(rnd, 10.5, 13), w2 = pencilSpan(rnd, 6.5, 9);
      const pts = pencilStroke([a[0] + j(), a[1] + j()], [b[0] + j(), b[1] + j()],
        flip ? w2 : w1, flip ? w1 : w2, pencilSpan(rnd, -1.6, 1.6));
      const poly = document.createElementNS(PENCIL_NS, 'polygon');
      poly.setAttribute('points', pencilFmt(pts));
      shape.appendChild(poly);
    });
  } else if (shapeName === 'star'){
    // Estrela de 5 pontas feita à mão: 5 riscos ligando os vértices de dois em dois (v0>v2>v4>v1>v3>v0),
    // cada um com a espessura variando e as pontas passando um pouco do cruzamento, como no desenho de lápis.
    const R = pencilSpan(rnd, 38, 42), rot = pencilSpan(rnd, -0.06, 0.06);
    const v = [];
    for (let i = 0; i < 5; i++){
      const a = -Math.PI / 2 + rot + i * 2 * Math.PI / 5;
      v.push([50 + Math.cos(a) * R, 54 + Math.sin(a) * R]);
    }
    const order = [0, 2, 4, 1, 3, 0];
    for (let k = 0; k < 5; k++){
      const a = v[order[k]], b = v[order[k + 1]];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const jx = () => pencilSpan(rnd, -2.2, 2.2), over = () => pencilSpan(rnd, -1.5, 3.5);
      const flip = rnd() < 0.5, w1 = pencilSpan(rnd, 7.4, 9), w2 = pencilSpan(rnd, 4.6, 6);
      const pts = pencilStroke([a[0] - ux * over() + jx(), a[1] - uy * over() + jx()], [b[0] + ux * over() + jx(), b[1] + uy * over() + jx()],
        flip ? w2 : w1, flip ? w1 : w2, pencilSpan(rnd, -1.4, 1.4));
      const poly = document.createElementNS(PENCIL_NS, 'polygon');
      poly.setAttribute('points', pencilFmt(pts));
      shape.appendChild(poly);
    }
  } else if (shapeName === 'diamond'){
    const a = pencilSpan(rnd, 31, 35), b = pencilSpan(rnd, 38, 42);
    const corners = [[50, 50 - b], [50 + a, 50], [50, 50 + b], [50 - a, 50]];
    shape.setAttribute('d', pencilHollowPolygon(rnd, corners, [50, 50], a * b / Math.hypot(a, b), pencilSpan(rnd, 8.5, 10), pencilSpan(rnd, 0.16, 0.26)));
    shape.setAttribute('fill-rule', 'evenodd');
  } else if (shapeName === 'dot'){
    const N = 22, rad = pencilSpan(rnd, 23, 27), ph1 = rnd() * 6.28, ph2 = rnd() * 6.28;
    const pts = [];
    for (let i = 0; i < N; i++){
      const a = i / N * 6.2832, w = 1 + 0.06 * Math.sin(2 * a + ph1) + 0.04 * Math.sin(3 * a + ph2);
      pts.push([50 + Math.cos(a) * rad * w, 50 + Math.sin(a) * rad * w]);
    }
    shape.setAttribute('d', pencilClosedPath(pts));
  } else if (shapeName === 'dash'){
    const flip = rnd() < 0.5, drift = pencilSpan(rnd, -3, 3);
    const w1 = pencilSpan(rnd, 16, 18.5), w2 = pencilSpan(rnd, 11, 13.5);
    const pts = pencilStroke([pencilSpan(rnd, 15, 19), 50 - drift], [pencilSpan(rnd, 81, 85), 50 + drift],
      flip ? w2 : w1, flip ? w1 : w2, pencilSpan(rnd, -1.4, 1.4));
    shape.setAttribute('d', 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z');
  } else if (shapeName === 'square'){
    const h = pencilSpan(rnd, 29, 33);
    const corners = [[50 - h, 50 - h], [50 + h, 50 - h], [50 + h, 50 + h], [50 - h, 50 + h]];
    shape.setAttribute('d', pencilHollowPolygon(rnd, corners, [50, 50], h, pencilSpan(rnd, 8.5, 10.2), pencilSpan(rnd, 0.16, 0.26)));
    shape.setAttribute('fill-rule', 'evenodd');
  } else if (shapeName === 'triangle'){
    const s = pencilSpan(rnd, 72, 78), hgt = s * 0.866;
    const top = 50 - hgt * 0.62, bot = top + hgt; // centraliza o triângulo no quadro
    const corners = [[50, top], [50 + s / 2, bot], [50 - s / 2, bot]];
    shape.setAttribute('d', pencilHollowPolygon(rnd, corners, [50, top + hgt * 2 / 3], s * 0.2887, pencilSpan(rnd, 8.5, 10), pencilSpan(rnd, 0.16, 0.26)));
    shape.setAttribute('fill-rule', 'evenodd');
  } else {
    const N = 28, rx = pencilSpan(rnd, 32, 36), ry = pencilSpan(rnd, 32, 36);
    const ph1 = rnd() * 6.28, ph2 = rnd() * 6.28, ph3 = rnd() * 6.28, tilt = rnd() * 6.28;
    const base = pencilSpan(rnd, 8, 9.8), thick = pencilSpan(rnd, 0.18, 0.28);
    const outer = [], inner = [];
    for (let i = 0; i < N; i++){
      const a = i / N * 6.2832;
      const wob = 1 + 0.035 * Math.sin(2 * a + ph1) + 0.025 * Math.sin(3 * a + ph2);
      const t = base * (1 + thick * Math.sin(a - tilt + ph3 * 0.2));
      outer.push([50 + Math.cos(a) * rx * wob, 50 + Math.sin(a) * ry * wob]);
      inner.push([50 + Math.cos(a) * (rx * wob - t), 50 + Math.sin(a) * (ry * wob - t)]);
    }
    shape.setAttribute('d', pencilClosedPath(outer) + pencilClosedPath(inner.reverse()));
    shape.setAttribute('fill-rule', 'evenodd');
  }
  shape.setAttribute('fill', 'currentColor');
  shape.setAttribute('stroke', 'currentColor');
  shape.setAttribute('stroke-width', '1.4');
  shape.setAttribute('stroke-linejoin', 'round');
  g.appendChild(shape);
  svg.appendChild(g);
  return svg;
}

// Linha de vitória a lápis dentro de um <svg viewBox="0 0 100 100">: trapézio levemente inclinado,
// com um "revelar" animado (máscara) no lugar da animação do traço reto.
function pencilWinLine(svg, c, color, seed){
  const rnd = pencilRng('line:' + seed + ':' + pencilSalt);
  const dx = c.x2 - c.x1, dy = c.y2 - c.y1;
  const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const end = (x, y, sgn) => {
    const off = pencilSpan(rnd, -1.5, 1.5), al = pencilSpan(rnd, -1.5, 1.5) * sgn;
    return [x + nx * off + ux * al, y + ny * off + uy * al];
  };
  const p1 = end(c.x1, c.y1, -1), p2 = end(c.x2, c.y2, 1);
  const thick = pencilSpan(rnd, 3.8, 4.6), thin = pencilSpan(rnd, 2.2, 3.0);
  const flip = rnd() < 0.5;
  const pts = pencilStroke(p1, p2, flip ? thin : thick, flip ? thick : thin, pencilSpan(rnd, -0.8, 0.8));
  const id = 'wl' + (++pencilMaskId);
  const mask = document.createElementNS(PENCIL_NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  ['x', 'y'].forEach((k) => mask.setAttribute(k, '-20'));
  ['width', 'height'].forEach((k) => mask.setAttribute(k, '140'));
  const reveal = document.createElementNS(PENCIL_NS, 'line');
  reveal.setAttribute('class', 'wl-reveal');
  reveal.setAttribute('x1', c.x1); reveal.setAttribute('y1', c.y1);
  reveal.setAttribute('x2', c.x2); reveal.setAttribute('y2', c.y2);
  mask.appendChild(reveal);
  svg.appendChild(mask);
  const poly = document.createElementNS(PENCIL_NS, 'polygon');
  poly.setAttribute('points', pencilFmt(pts));
  poly.style.fill = color;
  poly.style.stroke = color;
  poly.setAttribute('stroke-width', '1');
  poly.setAttribute('stroke-linejoin', 'round');
  poly.setAttribute('mask', 'url(#' + id + ')');
  svg.appendChild(poly);
}

// Selo: contorno do círculo de fundo meio torto (o símbolo por cima não muda). Devolve um border-radius.
function pencilBlob(seed){
  const rnd = pencilRng('blob:' + seed + ':' + pencilSalt);
  const r = () => Math.round(pencilSpan(rnd, 40, 60)) + '%';
  return r() + ' ' + r() + ' ' + r() + ' ' + r() + ' / ' + r() + ' ' + r() + ' ' + r() + ' ' + r();
}

// Barra de vantagem em trapézio irregular: uma ponta mais larga que a outra e laterais levemente tortas
// (recorte em %, valendo para a barra em pé e para a deitada do celular), borda inclinada entre X e O
// e linha do meio torta. Sorteado por partida.
function pencilApplyBarShape(){
  const bar = document.getElementById('evalBar');
  if (!bar) return;
  const rnd = pencilRng('bar:' + pencilSalt);
  const sgn = () => (rnd() < 0.5 ? -1 : 1);
  // [inicio, meio, fim] de uma lateral: uma ponta quase rente, a outra afastada
  const side = () => {
    const near = pencilSpan(rnd, 0, 3), far = pencilSpan(rnd, 8, 14), flip = rnd() < 0.5;
    const a = flip ? far : near, b = flip ? near : far;
    return [a, (a + b) / 2 + pencilSpan(rnd, -2, 2), b];
  };
  const L = side(), R = side(), T = side(), B = side();
  const f = (n) => n.toFixed(1);
  bar.style.setProperty('--clip-v', 'polygon(' + f(L[0]) + '% 0,' + f(100 - R[0]) + '% 0,' + f(100 - R[1]) + '% 50%,' +
    f(100 - R[2]) + '% 100%,' + f(L[2]) + '% 100%,' + f(L[1]) + '% 50%)');
  bar.style.setProperty('--clip-h', 'polygon(0 ' + f(T[0]) + '%,50% ' + f(T[1]) + '%,100% ' + f(T[2]) + '%,100% ' +
    f(100 - B[2]) + '%,50% ' + f(100 - B[1]) + '%,0 ' + f(100 - B[0]) + '%)');
  const near = pencilSpan(rnd, 0, 1), far = pencilSpan(rnd, 3, 5), flip = rnd() < 0.5;
  bar.style.setProperty('--ta', (flip ? far : near).toFixed(1) + 'px');
  bar.style.setProperty('--tb', (flip ? near : far).toFixed(1) + 'px');
  bar.style.setProperty('--mid-rot', (sgn() * pencilSpan(rnd, 3, 6)).toFixed(1) + 'deg');
}
pencilApplyBarShape();

// Grade grande (#): 4 traços de lápis, cada um um trapézio um pouco inclinado e com a espessura variando,
// sorteados por partida. Cada traço é uma <div> (posição em CSS, forma em clip-path), recriada a cada desenho do tabuleiro.
function pencilGridLines(boardEl){
  const rnd = pencilRng('grid:' + pencilSalt);
  const W = 12, C = W / 2; // largura da faixa (px) e seu centro
  ['p1', 'p2'].forEach((pos) => ['v', 'h'].forEach((dir) => {
    const t0 = pencilSpan(rnd, 1.3, 2.7), t1 = Math.max(1.3, Math.min(2.7, t0 + (rnd() < 0.5 ? -1 : 1) * pencilSpan(rnd, 0.6, 1.2)));
    const c0 = pencilSpan(rnd, -2.4, 2.4), c1 = pencilSpan(rnd, -2.4, 2.4);
    const cm = (c0 + c1) / 2 + pencilSpan(rnd, -0.9, 0.9), tm = (t0 + t1) / 2 + pencilSpan(rnd, -0.3, 0.3);
    const x = (v) => (v / W * 100).toFixed(1) + '%';
    const A = [[0, c0, t0], [50, cm, tm], [100, c1, t1]]; // [posição ao longo (%), desvio (px), meia espessura (px)]
    const pt = (u, off) => (dir === 'v' ? x(off) + ' ' + u + '%' : u + '% ' + x(off));
    const pts = A.map(([u, c, t]) => pt(u, C + c - t)).concat(A.slice().reverse().map(([u, c, t]) => pt(u, C + c + t)));
    const el = document.createElement('div');
    el.className = 'grid-line ' + dir + ' ' + pos;
    el.style.clipPath = 'polygon(' + pts.join(',') + ')';
    boardEl.appendChild(el);
  }));
}

// Marca do jogador nos cartões (placar e abertura do bot): a letra no estilo clássico; o símbolo desenhado nos demais.
// Só refaz o conteúdo quando o estilo muda.
function pencilFillMark(el, player){
  const style = pencilIconStyle();
  if (el.dataset.iconsApplied === style + player) return;
  el.dataset.iconsApplied = style + player;
  el.textContent = '';
  if (style === 'classic') el.textContent = player;
  else el.appendChild(pencilSymbol(player, 'mark', style));
}
function pencilRefreshScoreMarks(){
  pencilFillMark(document.querySelector('.score-card.x .score-mark'), 'X');
  pencilFillMark(document.querySelector('.score-card.o .score-mark'), 'O');
}
