/*
 * Painel de personalização (botão no menu): idioma, ícones (O × X ou quadrado × triângulo) e cores (3 pares).
 * As escolhas valem na hora e ficam salvas no navegador (aplicadas antes de desenhar a página por theme-init.js).
 * Depende de: i18n/i18n.js, ui/pencil.js, ui/screens.js (renderMenuDeco)
 */

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'pt', label: 'Português (BR)' }
];
const ICON_OPTIONS = [
  { id: 'classic', label: 'icons.classic' },
  { id: 'shapes', label: 'icons.shapes' },
  { id: 'stars', label: 'icons.stars' },
  { id: 'dots', label: 'icons.dots' }
];
const PALETTE_OPTIONS = [
  { id: 'default', label: 'palette.default' },
  { id: 'green', label: 'palette.green' },
  { id: 'pink', label: 'palette.pink' },
  { id: 'mono', label: 'palette.mono' },
  { id: 'cyan', label: 'palette.cyan' }
];
const SETTINGS_KEYS = { icons: 'uttt-icons', palette: 'uttt-palette' };

const settingsRoot = document.documentElement;
const settingsModal = document.getElementById('settingsModal');
const settingsButton = document.getElementById('btnSettings');
const optLang = document.getElementById('optLang');
const optIcons = document.getElementById('optIcons');
const optColors = document.getElementById('optColors');

function settingsSave(key, value){ try { localStorage.setItem(SETTINGS_KEYS[key], value); } catch (e) {} }

// Par de símbolos (O e X) no estilo dado, nas cores do contexto (variáveis CSS do cartão ou da página).
function settingsPair(style){
  const wrap = document.createElement('span');
  wrap.className = 'opt-pair';
  const o = pencilSymbol('O', 'pv-o', style), x = pencilSymbol('X', 'pv-x', style);
  o.classList.add('sym-o'); x.classList.add('sym-x');
  const times = document.createElement('span');
  times.className = 'times'; times.textContent = '×';
  wrap.append(o, times, x);
  return wrap;
}

// Cartões de ícone e de cor não têm texto: o nome fica só como rótulo de acessibilidade (data-i18n-aria).
function settingsOption(group, id, labelKey, content, extraClass, attrs, textless){
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'opt' + (extraClass ? ' ' + extraClass : '');
  b.dataset.id = id;
  b.setAttribute('role', 'radio');
  if (attrs) Object.keys(attrs).forEach((k) => b.setAttribute(k, attrs[k]));
  if (content) b.appendChild(content);
  if (textless){
    b.dataset.i18nAria = labelKey;
    b.setAttribute('aria-label', t(labelKey));
  } else {
    const label = document.createElement('span');
    if (labelKey){ label.dataset.i18n = labelKey; label.textContent = t(labelKey); } else label.textContent = id;
    b.appendChild(label);
  }
  group.appendChild(b);
  return b;
}

function settingsBuildPreview(){
  const box = document.getElementById('settingsPreview');
  box.textContent = '';
  const board = document.createElement('div');
  board.className = 'pv-board';
  ['X', 'O', null, null, 'X', 'O', 'O', null, 'X'].forEach((v, i) => {
    const cell = document.createElement('div');
    cell.className = 'pv-cell' + (v ? ' ' + v.toLowerCase() : '');
    if (v) cell.appendChild(pencilSymbol(v, 'pv' + i));
    board.appendChild(cell);
  });
  box.appendChild(board);
}

// Marca a escolha atual em cada grupo e refaz as amostras que dependem das outras escolhas.
function settingsRefresh(){
  const icons = pencilIconStyle(), palette = settingsRoot.dataset.palette || 'default';
  optLang.querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === currentLang)));
  optIcons.querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === icons)));
  optColors.querySelectorAll('.opt').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.id === palette));
    const old = b.querySelector('.opt-pair');
    if (old) old.remove();
    b.insertBefore(settingsPair(icons), b.firstChild); // a amostra de cor usa o estilo de ícone escolhido
  });
  optIcons.querySelectorAll('.opt').forEach((b) => {
    const old = b.querySelector('.opt-pair');
    if (old) old.remove();
    b.insertBefore(settingsPair(b.dataset.id), b.firstChild); // nas cores escolhidas
  });
  settingsBuildPreview();
}
window.refreshSettingsPanel = function(){ if (optLang.children.length) settingsRefresh(); };

function setIcons(id){
  settingsRoot.dataset.icons = PENCIL_ICON_STYLES[id] ? id : 'classic';
  settingsSave('icons', settingsRoot.dataset.icons);
  settingsRefresh();
  renderMenuDeco();
  pencilRefreshScoreMarks();
}
function setPalette(id){
  settingsRoot.dataset.palette = PALETTE_OPTIONS.some((o) => o.id === id) ? id : 'default';
  settingsSave('palette', settingsRoot.dataset.palette);
  settingsRefresh();
  if (typeof drawMarks === 'function') drawMarks();
}

LANGUAGE_OPTIONS.forEach((o) => {
  const b = settingsOption(optLang, o.code, null, null, 'opt-lang');
  b.querySelector('span').textContent = o.label;
  b.addEventListener('click', () => { setLanguage(o.code); settingsRefresh(); });
});
ICON_OPTIONS.forEach((o) => settingsOption(optIcons, o.id, o.label, null, 'opt-card', null, true).addEventListener('click', () => setIcons(o.id)));
PALETTE_OPTIONS.forEach((o) => settingsOption(optColors, o.id, o.label, null, 'opt-card pal-opt', { 'data-palette': o.id }, true).addEventListener('click', () => setPalette(o.id)));
settingsRefresh();

function openSettings(){
  settingsModal.hidden = false;
  settingsButton.setAttribute('aria-expanded', 'true');
  settingsRefresh();
  const first = optLang.querySelector('.opt[aria-checked="true"]') || optLang.querySelector('.opt');
  if (first) first.focus();
}
function closeSettings(){
  settingsModal.hidden = true;
  settingsButton.setAttribute('aria-expanded', 'false');
  settingsButton.focus();
}
settingsButton.addEventListener('click', openSettings);
document.getElementById('btnSettingsClose').addEventListener('click', closeSettings);
settingsModal.querySelector('[data-close]').addEventListener('click', closeSettings);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !settingsModal.hidden) closeSettings(); });
