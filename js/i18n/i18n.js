/*
 * Tradução: dicionários por idioma, t(chave, parâmetros) e aplicação nos textos fixos do HTML.
 * Idioma padrão: English. A escolha do usuário fica salva no navegador.
 * Depende de: nada (en.js e pt-br.js preenchem I18N em seguida).
 */

const I18N = {};
const LANGUAGES = ['en', 'pt'];
const DEFAULT_LANGUAGE = 'en';
const LANGUAGE_STORAGE_KEY = 'uttt-lang';

function readSavedLanguage(){
  try {
    const v = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return LANGUAGES.indexOf(v) >= 0 ? v : null;
  } catch (e) { return null; }
}
let currentLang = readSavedLanguage() || DEFAULT_LANGUAGE;

// t('chave') ou t('chave', { nome: valor }): troca {nome} pelo valor. Sem tradução, cai no inglês e depois na chave.
function t(key, params){
  const dict = I18N[currentLang] || {};
  let s = dict[key];
  if (s === undefined) s = (I18N[DEFAULT_LANGUAGE] || {})[key];
  if (s === undefined) s = key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] === undefined ? m : params[k]));
  return s;
}

// Textos fixos do HTML: data-i18n (texto), data-i18n-html, data-i18n-title, data-i18n-placeholder, data-i18n-aria.
function applyStaticI18n(){
  document.documentElement.lang = t('lang.code');
  document.title = t('app.title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  if (window.refreshThemeTitle) window.refreshThemeTitle();
  if (window.refreshLanguagePicker) window.refreshLanguagePicker();
}

function setLanguage(lang){
  if (LANGUAGES.indexOf(lang) < 0) return;
  currentLang = lang;
  try { localStorage.setItem(LANGUAGE_STORAGE_KEY, lang); } catch (e) {}
  applyStaticI18n();
}
