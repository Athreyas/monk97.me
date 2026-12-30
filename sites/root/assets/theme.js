/* Theme: three states — auto (follow the OS), light, dark.
 *
 * Loaded WITHOUT defer, in <head>, on purpose: it has to write
 * data-theme before the first paint or the page flashes the wrong
 * colours on load. It is small enough that blocking costs nothing.
 *
 * The site and the lab are two addresses, and localStorage belongs to one, so
 * a choice made on either used to stay there. It is a cookie on monk97.me now,
 * read by both. Nothing is stored until someone picks light or dark.
 */
(function () {
  var KEY = 'monk97-theme';
  var root = document.documentElement;
  var ours = /(^|\.)monk97\.me$/.test(location.hostname);
  var read = function () {
    var m = /(?:^|; )monk97-theme=(light|dark)(?:;|$)/.exec(document.cookie);
    return m ? m[1] : null;
  };
  var write = function (mode) {
    document.cookie = KEY + '=' + (mode === 'auto' ? '' : mode) + '; Path=/; SameSite=Lax; Max-Age=' + (mode === 'auto' ? 0 : 31536000) +
      (ours ? '; Domain=monk97.me' : '') + (location.protocol === 'https:' ? '; Secure' : '');
  };

  root.classList.add('js');   /* lets CSS know reveals are safe to hide */

  var apply = function () {
    var saved = read();
    if (saved) root.setAttribute('data-theme', saved);
    else root.removeAttribute('data-theme');   /* auto */
  };
  apply();
  /* What was picked for the old design doesn't carry over: everyone starts on auto. */
  try { localStorage.removeItem('monk97:theme'); } catch (e) {}

  /* Motion preference, set via `settings motion`. Applied here for the same
     reason as the theme: after first paint is too late. */
  try {
    var m = localStorage.getItem('monk97:motion');
    if (m === 'reduced') root.setAttribute('data-motion', 'reduced');
  } catch (e) {}

  /* Shared with site.js, which owns the button in the rail. */
  window.__theme = {
    KEY: KEY,
    order: ['auto', 'light', 'dark'],
    apply: apply,
    get: function () {
      return root.getAttribute('data-theme') || 'auto';
    },
    set: function (mode) {
      if (mode === 'auto') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', mode);
      write(mode);   /* with cookies refused, the choice just won't persist */
    },
    next: function () {
      var o = this.order;
      var i = o.indexOf(this.get());
      var mode = o[(i + 1) % o.length];
      this.set(mode);
      return mode;
    }
  };
})();
