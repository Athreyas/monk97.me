/*
 * land.js: puts the landscape on each page.
 *   home      the whole sky, behind the prompt
 *   writing   the same hill at the foot of the page, where he writes; the pen takes the color of the piece you point at
 *   projects  his workbench there, putting together whichever project is picked
 *   résumé    no landscape, only him beside the name: at the desk, nerding out, taking photos
 * monk.js lets visitors click him.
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

    /* The weather, for the mood of the sky: how sunny, cloudy, wet, foggy or windy, never a number. Visitors in Asia see
     * Hyderabad's, everyone else the Bay Area's. The device's time zone says which; nobody's location is asked for.
     * The Bay is five places, because the coast, the valleys and the hills rarely agree: San Francisco, Oakland, San Jose,
     * Walnut Creek and the Altamont Pass, where the windmills are. Wind is an extra on top of any weather, and only there
     * when the gusts of all the places together are strong.
     * Asked once in a quarter of an hour, and not at all if the last answer is still fresh. Without one the sky is clear.
     * The same service the prompt's `weather` reads; it is asked about these places, not about the visitor. */
    var asia = false; try { asia = /^Asia\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) {}
    var HERE = asia ? { key: 'monk97:hyd', name: 'Hyderabad', at: 'latitude=17.39&longitude=78.49' }
      : { key: 'monk97:bay', name: 'The Bay Area', at: 'latitude=37.77,37.80,37.34,37.91,37.74&longitude=-122.42,-122.27,-121.89,-122.06,-121.65' };
    var KEY = HERE.key, FRESH = 9e5, KINDS = /^(clear|some|clouds|fog|drizzle|rain|storm|snow)$/;
    var mood = function (all) {
      var n = { drizzle: 0, rain: 0, storm: 0, snow: 0, fog: 0 }, cover = 0, half = all.length / 2, gust = 0;
      all.forEach(function (d) {
        var c = d.current, code = +c.weather_code, is = code >= 95 ? 'storm' : code >= 71 && code <= 77 || code === 85 || code === 86 ? 'snow' : code >= 51 && code <= 57 ? 'drizzle' : code >= 61 && code <= 82 ? 'rain' : code === 45 || code === 48 ? 'fog' : '';
        if (is) n[is]++;
        cover += (isFinite(c.cloud_cover) ? +c.cloud_cover : [0, 20, 50][code] || (code ? 100 : 0)) / all.length;
        gust += (isFinite(c.wind_gusts_10m) ? +c.wind_gusts_10m : 1.5 * c.wind_speed_10m || 0) / all.length;
      });
      var wet = n.drizzle + n.rain + n.storm;
      return {
        is: n.snow >= half ? 'snow' : wet >= half ? (n.storm * 2 >= wet ? 'storm' : n.drizzle * 2 > wet ? 'drizzle' : 'rain') : n.fog >= half ? 'fog' : cover >= 65 ? 'clouds' : cover >= 25 ? 'some' : 'clear',
        wind: gust < 34 ? 0 : Math.round(Math.min(1, (gust - 22) / 45) * 100) / 100                                 /* km/h: none under 34, 52 is very windy, 67 as wild as it gets */
      };
    };
    var show = function (m) { sky.weather(m.is, m.wind, HERE.name); ctl.title = HERE.name + ' right now: ' + sky.words(); };
    var ask = function () {
      if (document.hidden) return;
      var old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (old && Date.now() - old.at < FRESH && KINDS.test(old.is) && typeof old.wind === 'number') return show(old);
      fetch('https://api.open-meteo.com/v1/forecast?' + HERE.at + '&current=weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m', { referrerPolicy: 'no-referrer' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(0); })
        .then(function (d) {
          var m = mood([].concat(d)); show(m);
          try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), is: m.is, wind: m.wind })); } catch (e) {}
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

  /* and he can be talked to. On the résumé he answers from beside himself, elsewhere from above */
  var mid = $('#mid');
  /* how far the name and the role reach, seen from his box: in a narrow window there's no room left of him */
  var words = function () {
    var r = document.createRange(), x = box.getBoundingClientRect().left;
    return Math.max.apply(null, [].map.call(box.parentNode.querySelectorAll('h1, .role'), function (e) { r.selectNodeContents(e); return r.getBoundingClientRect().right - x; }));
  };
  if (window.Monk) window.Monk({ page: page, who: sky, host: page === 'resume' ? box : mid, at: function (h) {
    if (page === 'resume') return { x: h.x, y: h.y, right: h.small, end: h.small ? h.h : 0, w: h.w, words: h.small ? null : words };
    if (page === 'home') return { x: h.x, y: h.y - h.top + mid.scrollTop, from: h.left + 10, to: h.w - 14 };
    return { x: h.x, y: mid.clientHeight - h.h + h.y + mid.scrollTop, from: h.small ? 10 : h.left, to: h.w - 16 };
  } });

  /* the dog, to the right of him: clear of the desk, the workbench, and at home of most of what he gets up to. When he's out
   * running, biking or walking the dog keeps up with him, and when he drives the dog rides along */
  if (window.__dog && page !== 'resume') window.__dog.put({ host: mid, who: sky, words: '.peek, .card, .rows .row', at: function () {
    var h = sky.him(); if (!h) return null;
    var top = function (y) { return page === 'home' ? y - h.top + mid.scrollTop : mid.clientHeight - h.h + y + mid.scrollTop; };
    if (h.ride) return { ride: { x: h.ride.x, y: top(h.ride.y), b: h.ride.b * 0.62, right: h.ride.right }, still: h.still };
    var b = Math.max(3, Math.min(5, Math.round(h.b * 0.8))), x = h.far ? h.x + 10 * h.b + 8 * b : page === 'home' ? h.x + 0.36 * (h.w - h.left) : h.x + (page === 'projects' ? 22 : 12) * h.b + 8 * b;
    return { x: x, from: (h.small ? 0 : h.left) + 8 * b + 24, to: h.w - 8 * b - 14, b: b, moves: h.far, still: h.still, key: h.w + ' ' + h.left,
      floor: function (x) { var y = sky.ground(x) + b; if (h.small) y = Math.min(y, h.bottom - 5); return top(y); } };
  } });
})();
