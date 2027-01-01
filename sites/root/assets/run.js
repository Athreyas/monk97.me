/* run.js: the uptime run. Pagers come along the hill, he jumps, and the birds (the stars, at night)
 * hold up how long he's been up. One button: space, a click or a tap; hold it to jump higher.
 *
 * sky.js lends him out (sky.own) and keeps drawing everything else. Lengths are in blocks of the
 * monk, so it plays the same on a phone. monk.js fetches this file when somebody starts a run.
 */
(function () {
  'use strict';
  var KEY = 'monk97:uptime', G = 245, JUMP = 84, CUT = 48;                     /* blocks a second, and a second again */
  /* r red light, k case, s steel, w paper, y seal, g screen */
  var THINGS = [
    { w: 7, h: 6, buzz: 1, art: ['.kkkkk.', 'kgggggk', 'kgrgrgk', 'kgggggk', 'kkkkkkk', 'kskskrk'], says: ['it\'s dns', '3:02 am', 'quick question', 'works for me', 'cert expired', 'ping?'] },
    { w: 15, h: 6, buzz: 1, art: ['.kkkkk...kkkkk.', 'kgggggk.kgggggk', 'kgrgrgk.kggrggk', 'kgggggk.kgrrrgk', 'kkkkkkk.kkkkkkk', 'kskskrk.kskskrk'], says: ['and its friend', 'two alerts, one cause', 'the follow-up'], from: 14 },
    { w: 8, h: 9, art: ['.ssssss.', 'sSSSSSSs', 's.ssss.s', 'ssssssss', 'sSSSSSSs', 'ssssssss', 'sSSSSSSs', 'ssssrsss', '.ssssss.'], says: ['disk full', 'disk 97%', '/var/log'], from: 8 },
    { w: 9, h: 8, art: ['wwwwwww..', 'wSSSSSw..', 'wwwwwwwww', '.wSSSSSww', '.wwwwwwww', 'wwwwwwww.', 'wSSSSSww.', 'wwwwwwww.'], says: ['friday deploy', 'tickets', 'one small change', 'the migration'], from: 22 },
    { w: 8, h: 10, art: ['...yy...', '..yyyy..', '.y.yy.y.', '.yyyyyy.', '..yyyy..', '..ssss..', '.ssssss.', '.srssrs.', '.ssssss.', 'kkkkkkkk'], says: ['the bell', 'sev 2', 'war room'], from: 40 }
  ];

  window.UptimeRun = function (o) {
    var sky = o.sky, mid = o.mid, L = o.lines, api = { on: false };
    var bar = document.createElement('div'), up = document.createElement('b'), rec = document.createElement('b'), how = document.createElement('span'), end = document.createElement('button');
    bar.className = 'run'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Uptime run'); bar.hidden = true;
    var part = function (words, b) { var s = document.createElement('span'); s.appendChild(document.createTextNode(words)); s.appendChild(b); bar.appendChild(s); return s; };
    part('up ', up); var best = part('best ', rec); how.className = 'run__how'; bar.appendChild(how); end.type = 'button'; end.textContent = 'end'; bar.appendChild(end); o.host.appendChild(bar);
    var top = 0; try { top = +localStorage.getItem(KEY) || 0; } catch (e) {}

    var state, secs, y, v, held, want, list, next, far, shown, since, seen, hit, legs;
    var time = function (s) { s = Math.floor(s); return Math.floor(s / 60) % 100 + ':' + ('0' + s % 60).slice(-2); };
    var speed = function () { return 46 + 52 * (1 - Math.exp(-secs / 80)); };

    function reset() {
      state = 'up'; secs = 0; y = 0; v = 0; held = false; want = 0; list = []; next = 62; far = 0; shown = ''; since = 0; seen = {}; hit = null; legs = 0;
      up.textContent = '0:00'; best.hidden = !top; rec.textContent = time(top); how.textContent = sky.him().small ? 'tap to jump, hold for higher' : 'space or click jumps, hold for higher · esc ends';
      o.hush(false); sky.spell('0:00', 'Uptime run. The monk is running, and the sky shows how long he has been up.');
    }
    /* one after another, never closer than a landing and a breath */
    function send() {
      var can = THINGS.filter(function (q) { return !q.from || secs >= q.from; }), q = can[Math.floor(Math.random() * can.length)], fresh = q.says.filter(function (s) { return !seen[s]; });
      if (!fresh.length) { q.says.forEach(function (s) { seen[s] = 0; }); fresh = q.says; }
      var s = fresh[Math.floor(Math.random() * fresh.length)]; seen[s] = 1;
      list.push({ q: q, a: far + 200, says: s }); next = far + q.w + speed() * (0.98 + Math.random() * 1.05);
    }
    function press() {
      if (document.querySelector('dialog[open]')) return;
      if (state === 'up') { held = true; want = 0.13; } else if (since > 0.75) again();
    }
    function again() { if (state === 'down' && since > 0.5) { reset(); mid.focus({ preventScroll: true }); } }

    function step(dt) {
      since += dt; if (document.querySelector('dialog[open]')) return;
      if (state !== 'up') { y = Math.max(0, y + v * dt); v -= G * dt; if (y <= 0) v = 0; return; }
      var go = speed() * dt; secs += dt; far += go; legs += go;
      if (want > 0) { want -= dt; if (y === 0) { v = JUMP; want = 0; y = 0.01; } }
      /* let go early and he comes down early */
      if (v > CUT && !held && y > 5) v = CUT;
      if (y > 0) { y += v * dt; v -= G * dt; if (y <= 0) { y = 0; v = 0; } }
      if (far >= next) send();
      while (list.length && list[0].a - far - start() < -60) list.shift();
      var w = time(secs - secs % 5); if (w !== shown) { shown = w; sky.spell(w); }
      w = time(secs); if (up.textContent !== w) up.textContent = w;
      list.forEach(function (t) { var a = t.a - far - start(); if (state === 'up' && a < 0.8 && a + t.q.w > -0.4 && y < t.q.h - 2) fall(t); });
    }
    /* how far off they start: just past the right edge. The distance he sees is the width he has, up to a limit */
    var gap = 120; function start() { return 200 - gap; }
    function fall(t) {
      state = 'down'; since = 0; hit = t; held = false; v = Math.min(v, 0);
      var s = Math.floor(secs), record = s > top && s >= 5, rank = L.rank.filter(function (r) { return s >= r[0]; }).pop()[1];
      if (record) { top = s; try { localStorage.setItem(KEY, s); } catch (e) {} }
      rec.textContent = time(top); best.hidden = !top; how.textContent = '';
      sky.scatter(); setTimeout(function () { if (api.on && state === 'down') sky.spell(time(s), 'The run is over. He was up for ' + time(s) + '.'); }, 420);
      setTimeout(function () {
        if (!api.on || state !== 'down') return;
        o.say({ text: 'up ' + time(s) + '. root cause: ' + t.says.replace('?', '') + '. ' + rank + (record ? ' ' + L.best : ''), stay: true, picks: [[L.again[0], again], [L.again[1], stop]] });
      }, 620);
    }

    /* ---- drawn in the landscape's own blocks ---- */
    function draw(E) {
      var b = E.b, x = E.x, S = E.G.small || E.G.s, wide = S ? E.W : E.G.w, left = S ? 0 : E.G.left, px = left + wide * 0.2, room = (E.W - px) / b; gap = Math.min(room + 4, 200);
      var ground = function (q) { return Math.min(E.ground(q - 5), E.ground(q + 5)); }, gy = ground(px), C = E.C2, i;
      var dot = function (c, a, q, w, h) { x.fillStyle = E.css(typeof c === 'string' ? C[c] : c); x.fillRect(a, q, w + 0.3, h + 0.3); };
      /* the hill goes by: tufts and pebbles */
      for (i = 0; i < 26; i++) { var t = (((i * 9.7 + E.rnd(i + 40) * 6 - far) % 250) + 250) % 250 - 60, gx = px + t * b; if (gx < left - 4 || gx > E.W + 4) continue; dot(E.blend(E.K.near, E.K.low, i % 3 ? 0.16 : 0.34), gx, ground(gx) + (i % 4) * b * 1.1, b * (1 + i % 3), b * 0.6); }
      list.forEach(function (o) {
        var a = o.a - far - start(), ox = px + a * b, q = o.q; if (ox > E.W + 10 || ox + q.w * b < left - 30) return;
        var oy = ground(ox + q.w * b / 2), on = Math.floor(since * 5) % 2, hop = q.buzz && state === 'up' && !E.calm ? Math.abs(Math.sin(far * 0.16 + o.a)) * 0.7 : 0;
        if (E.night > 0 && on) { x.globalAlpha = 0.13 * E.night; dot('r', ox - 3 * b, oy - (q.h + 3) * b, (q.w + 6) * b, (q.h + 3) * b); x.globalAlpha = 1; }
        var P = { k: C.k, s: C.s, S: E.blend(C.s, C.k, 0.45), w: E.night > 0.5 ? E.blend(C.w, C.s, 0.25) : C.w, y: C.y, g: E.tm > 0.5 ? [86, 120, 96] : [150, 186, 150], r: on || o === hit ? [255, 82, 92] : [120, 40, 52] };
        q.art.forEach(function (row, n) { for (var m = 0; m < row.length; m++) if (P[row[m]]) dot(P[row[m]], ox + m * b, oy - (q.h - n + hop) * b, b, b); });
        if (q.buzz && on && state === 'up') { dot('r', ox - 1.6 * b, oy - (q.h - 0.5) * b, 0.6 * b, 2 * b); dot('r', ox + (q.w + 1) * b, oy - (q.h - 0.5) * b, 0.6 * b, 2 * b); }
        /* its name, on a dark strip so that it reads in any light */
        if (a < 7 || o === hit) return;
        var f = S ? 10 : 12; x.font = f + "px 'JetBrains Mono', ui-monospace, monospace"; x.textBaseline = 'alphabetic'; var tw = x.measureText(o.says).width, tx = Math.min(ox + q.w * b / 2 - tw / 2, E.W - tw - 8), ty = oy - (q.h + 2.6) * b;
        x.globalAlpha = E.clamp((a - 7) / 6); x.fillStyle = 'rgba(17,17,27,0.82)'; x.fillRect(tx - 4, ty - f, tw + 8, f + 5); x.fillStyle = 'rgb(205,214,244)'; x.fillText(o.says, tx, ty); x.globalAlpha = 1;
      });
      /* him */
      var lift = y * b; E.at(px, gy - (state === 'up' ? 12 : 16) * b - lift); x.save();
      if (state === 'up') {
        x.translate(px - E.mx - 5.5 * b, gy - lift - E.my - 12 * b); i = y > 0 ? (v > 0 ? 0 : 2) : Math.floor(legs / 5.6) % 4; E.pose(E.POSE.run[i], 0, y > 0 ? 0 : i % 2 ? -0.5 : 0);
        if (y === 0) for (i = 0; i < 3; i++) { var k = (legs / 22 + i / 3) % 1; x.globalAlpha = (1 - k) * 0.5; E.B(E.blend(E.K.near, E.K.low, 0.5), -1 - k * 4, 11.4 - k * 1.6, 1 - k * 0.4, 1 - k * 0.4); } x.globalAlpha = 1;
      } else {
        /* down: he takes a seat, and three little lights go round */
        x.translate(px - E.mx - 6.5 * b, gy - lift - E.my - 13 * b); E.seated();
        for (i = 0; i < 3; i++) { var w = (E.calm ? 0.6 : since * 3) + i * 2.1; E.B(i ? 'y' : 'r', 6 + Math.cos(w) * 4.4, -2 + Math.sin(w) * 1.1, 0.9, 0.9); }
      }
      x.restore(); place();
    }
    function place() { var h = sky.him(), v = (h.small ? h.bottom - h.top : h.bottom - h.top - bar.offsetHeight) + mid.scrollTop, set = function (k, n) { n = Math.round(n) + 'px'; if (bar.style[k] !== n) bar.style[k] = n; }; set('top', v); set('left', h.small ? 0 : h.left); set('width', h.small ? h.w : h.w - h.left); }

    /* ---- keys and taps, only while it's on ---- */
    var typing = function (e) { return /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); }, take = function (e) { e.preventDefault(); e.stopPropagation(); };
    function down(e) {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') { take(e); return stop(); }
      var onBtn = e.target.tagName === 'BUTTON' || e.target.tagName === 'A';
      if (e.key === ' ' || e.key === 'ArrowUp') { if (onBtn && e.key === ' ') { if (state === 'down' && since < 0.75) take(e); return; } take(e); if (!e.repeat) press(); }
      else if (e.key === 'ArrowDown') take(e);
      else if (e.key === 'Enter' && !onBtn && state === 'down') { take(e); press(); }
    }
    function lift(e) { if (e.type !== 'keyup' || e.key === ' ' || e.key === 'ArrowUp') held = false; }
    function touch(e) { if (e.button || e.target !== mid) return; e.preventDefault(); press(); }
    function field(e) { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) stop(); }          /* somebody wants the prompt */
    var EV = [[window, 'keydown', down, true], [window, 'keyup', lift, true], [mid, 'pointerdown', touch, false], [window, 'pointerup', lift, true], [window, 'pointercancel', lift, true], [window, 'blur', lift, false], [document, 'focusin', field, false]];

    function stop() {
      if (!api.on) return; api.on = false; EV.forEach(function (e) { e[0].removeEventListener(e[1], e[2], e[3]); });
      mid.classList.remove('is-run'); bar.hidden = true; o.hush(false); sky.own(null); o.over(document.activeElement);
    }
    end.onclick = stop;
    api.start = function () {
      if (api.on) return; api.on = true; if (document.activeElement) document.activeElement.blur();
      if (sky.him().small) mid.scrollTop = 0;
      bar.hidden = false; mid.classList.add('is-run'); mid.focus({ preventScroll: true });
      state = 'up'; list = []; far = y = v = secs = since = legs = 0; sky.own({ draw: draw, step: step }); reset(); place();
      EV.forEach(function (e) { e[0].addEventListener(e[1], e[2], e[3]); });
    };
    api.stop = stop; api._ = { get s() { return { state: state, secs: secs, y: y, list: list, far: far, gap: gap }; }, press: press, lift: function () { held = false; }, start: start };
    return api;
  };
})();
