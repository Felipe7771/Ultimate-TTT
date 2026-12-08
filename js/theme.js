/* Botão de tema claro/escuro. */

(function(){
  var root = document.documentElement, btn = document.getElementById('btnTheme');
  function apply(t){
    root.dataset.theme = t;
    refreshTitle();
  }
  // O texto vem do sistema de tradução (js/i18n); antes dele carregar, o título fica vazio.
  function refreshTitle(){
    btn.title = typeof window.t === 'function' ? window.t(root.dataset.theme === 'dark' ? 'theme.light' : 'theme.dark') : '';
    btn.setAttribute('aria-label', btn.title);
  }
  window.refreshThemeTitle = refreshTitle;
  function saved(){ try { return localStorage.getItem('uttt-tema'); } catch (e) { return null; } }
  apply(root.dataset.theme);
  btn.addEventListener('click', function(){
    var t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(t);
    try { localStorage.setItem('uttt-tema', t); } catch (e) {}
  });
  if (window.matchMedia){
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function(e){ if (!saved()) apply(e.matches ? 'dark' : 'light'); });
  }
})();
