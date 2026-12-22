// Thème jour/nuit : appliqué avant l'affichage, puis bouton en haut de la page.
(function () {
  var KEY = 'dalfine-theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* sans stockage */ }
  if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);

  function current() {
    var t = root.getAttribute('data-theme');
    return t === 'dark' || t === 'light' ? t : (media.matches ? 'dark' : 'light');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('theme');
    if (!b) return;
    function paint() {
      var dark = current() === 'dark';
      b.innerHTML = dark ? SUN : MOON;
      b.setAttribute('aria-label', dark ? 'Passer en mode jour' : 'Passer en mode nuit');
      b.title = dark ? 'Mode jour' : 'Mode nuit';
    }
    paint();
    b.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(KEY, next); } catch (e) { /* sans stockage */ }
      paint();
    });
    if (media.addEventListener) media.addEventListener('change', paint);
  });
})();
