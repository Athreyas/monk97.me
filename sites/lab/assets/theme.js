/* Theme: three states — auto (light while the sun is up, dark after), light, dark.
 *
 * Auto goes by the visitor's own clock and date, not by the system's setting. Without
 * this script the stylesheet falls back to the system.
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

  /* Sunrise and sunset without asking where anyone is: the clock change says which half of the
     world this is, the date does the rest. Good to about half an hour. sky.js has the same sum. */
  var up = function () {
    var d = new Date(), y = d.getFullYear(), jan = new Date(y, 0, 1).getTimezoneOffset(), jul = new Date(y, 6, 1).getTimezoneOffset();
    var n = Math.round((new Date(y, d.getMonth(), d.getDate()) - new Date(y, 0, 1)) / 864e5) + 1;
    var tilt = -0.409 * Math.cos(2 * Math.PI * (n + 10) / 365), lat = jan === jul ? 0 : jan > jul ? 0.66 : -0.66;
    var half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(tilt)))) / Math.PI * 720 + 4;
    var noon = 726 + (jan !== jul && d.getTimezoneOffset() === Math.min(jan, jul) ? 60 : 0), m = d.getHours() * 60 + d.getMinutes();
    return m >= Math.round(noon - half) && m < Math.round(noon + half);
  };

  var mode = 'auto', tell = function () {};
  var show = function () {
    var look = mode === 'auto' ? (up() ? 'light' : 'dark') : mode;
    if (root.getAttribute('data-theme') !== look) root.setAttribute('data-theme', look);
    /* the browser's own bar goes along */
    [].forEach.call(document.querySelectorAll('meta[name="theme-color"]'), function (m) { m.content = look === 'light' ? '#f4f5fa' : '#11111b'; });
    tell(look);
  };
  var apply = function () { mode = read() || 'auto'; show(); };
  apply();
  setInterval(function () { if (mode === 'auto') show(); }, 20000);
  /* paper is always light */
  window.addEventListener('beforeprint', function () { root.setAttribute('data-theme', 'light'); });
  window.addEventListener('afterprint', show);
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
      return mode;
    },
    set: function (m) {
      mode = m; show();
      write(m);   /* with cookies refused, the choice just won't persist */
    },
    listen: function (f) { tell = f; show(); },   /* the sky is told, too */
    next: function () {
      var o = this.order;
      var i = o.indexOf(this.get());
      var mode = o[(i + 1) % o.length];
      this.set(mode);
      return mode;
    }
  };
})();
