/*
 * Botão de idioma do menu (globo): abre a lista de idiomas e troca o idioma do sistema.
 * Só aparece no menu (a regra de visibilidade está em css/lang.css).
 * Depende de: i18n/i18n.js
 */

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'pt', label: 'Português (BR)' }
];
const langPicker = document.getElementById('langPicker');
const langButton = document.getElementById('btnLang');
const langMenu = document.getElementById('langMenu');

function closeLanguageMenu(){
  langMenu.hidden = true;
  langButton.setAttribute('aria-expanded', 'false');
}
function openLanguageMenu(){
  langMenu.hidden = false;
  langButton.setAttribute('aria-expanded', 'true');
}
// Marca o idioma atual na lista (chamada a cada troca de idioma).
window.refreshLanguagePicker = function(){
  langMenu.querySelectorAll('.lang-option').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.lang === currentLang));
  });
};

LANGUAGE_OPTIONS.forEach((opt) => {
  const li = document.createElement('li');
  li.setAttribute('role', 'none');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'lang-option';
  b.dataset.lang = opt.code;
  b.setAttribute('role', 'menuitemradio');
  b.textContent = opt.label;
  b.addEventListener('click', () => { setLanguage(opt.code); closeLanguageMenu(); langButton.focus(); });
  li.appendChild(b);
  langMenu.appendChild(li);
});

langButton.addEventListener('click', () => { if (langMenu.hidden) openLanguageMenu(); else closeLanguageMenu(); });
document.addEventListener('mousedown', (e) => { if (!langMenu.hidden && !langPicker.contains(e.target)) closeLanguageMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !langMenu.hidden){ closeLanguageMenu(); langButton.focus(); } });
