/*
 * land.js: puts the landscape on each page.
 *   home      the whole sky, behind the prompt
 *   writing   the same hill at the foot of the page, where he writes; the pen takes the color of the piece you point at
 *   projects  his workbench there, putting together whichever project is picked
 *   résumé    no landscape, only him beside the name: at the desk, nerding out, taking photos
 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, page = document.body.dataset.page, sky, box;
  if (!window.Sky || !window.ResizeObserver) return;

  if (page === 'home') {
    var hail = $('.skyday');
    sky = window.Sky({ stage: $('.sky'), mid: $('#mid'), pane: $('.page.home'),
      fest: function (name, words) { if (hail) { hail.textContent = words || ''; hail.hidden = !words; } } });
    /* the switch says what the picture is doing. Where motion is reduced, by the system or by `settings motion reduced`, it stands still whatever the switch says */
    var ctl = $('.skyctl'), held = false, less = window.matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
    var say = function () {
      var calm = less.matches || root.getAttribute('data-motion') === 'reduced', still = calm || held;
      $('.skyctl b').textContent = still ? 'still' : 'moving'; ctl.setAttribute('aria-pressed', !still); ctl.disabled = calm;
    };
    ctl.onclick = function () { held = !held; sky.hold(held); say(); };
    if (less.addEventListener) less.addEventListener('change', say);
    new MutationObserver(say).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    say();

    /* San Francisco's weather, for the mood of the sky: gray, wet, foggy or windy, never a number.
     * Asked once in half an hour, and not at all if the last answer is still fresh. Without one the sky is clear.
     * The same service the prompt's `weather` reads; it is asked about the city, not about the visitor. */
    var KEY = 'monk97:sky', HALF = 18e5;
    var mood = function (code, wind) {
      if (code >= 51 && code <= 67 || code >= 80 && code <= 82 || code >= 95) return 'rain';
      if (code === 45 || code === 48) return 'fog';
      return wind >= 32 ? 'wind' : code === 3 || code >= 71 ? 'clouds' : 'clear';
    };
    var ask = function () {
      if (document.hidden) return;
      var old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (old && Date.now() - old.at < HALF && /^(clear|clouds|fog|rain|wind)$/.test(old.is)) return sky.weather(old.is);
      fetch('https://api.open-meteo.com/v1/forecast?latitude=37.77&longitude=-122.42&current=weather_code,wind_speed_10m', { referrerPolicy: 'no-referrer' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(0); })
        .then(function (d) {
          var is = mood(+d.current.weather_code, +d.current.wind_speed_10m); sky.weather(is);
          try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), is: is })); } catch (e) {}
        }).catch(function () {});
    };
    ask(); setInterval(ask, 3e5); document.addEventListener('visibilitychange', ask);
  } else if (page === 'resume') {
    box = $('.three');
    if (box) sky = window.Sky({ stage: box, bare: true, act: ['desk', 'nerd', 'photo'] });
  } else if ((page === 'writing' || page === 'projects') && (box = $('.land'))) {
    sky = window.Sky({ stage: box, act: page === 'writing' ? 'write' : 'build' });
    var rows = [].slice.call(document.querySelectorAll('.rows .row'));
    var seen = function () {
      rows.forEach(function (r, i) {
        if (!r.classList.contains('on')) return;
        var m = /^#?([0-9a-f]{6})$/i.exec(getComputedStyle(r).getPropertyValue('--c').trim()), c = m ? [0, 2, 4].map(function (k) { return parseInt(m[1].substr(k, 2), 16); }) : null;
        sky.pick(i, c);
      });
    };
    seen(); rows.forEach(function (r) { new MutationObserver(seen).observe(r, { attributes: true, attributeFilter: ['class'] }); });
    new MutationObserver(function () { setTimeout(seen, 750); }).observe(document.documentElement, { attributes: true });
  }
  if (!sky) return;
  window.__theme.listen(sky.theme);
})();
