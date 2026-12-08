/*
 * Aviso temporário no topo da tela e escape de HTML.
 * Depende de: nada além do DOM (#topBanner).
 */

let bannerTimeout = null;
function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function showNotification(message, subtitle){
  const el = document.getElementById('topBanner');
  el.innerHTML = message + (subtitle ? '<span class="tb-sub">' + subtitle + '</span>' : '');
  el.classList.add('show');
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => el.classList.remove('show'), 5000);
}
