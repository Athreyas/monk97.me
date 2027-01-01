/*
 * sky-days.js: weekends and holidays for sky.js. Needed only on those days.
 *
 * The weekend's outings are picked by the date, so everyone sees the same one and it
 * lasts the day. Holidays that follow the moon are listed by year below: one date for
 * visitors in India, one for everyone else.
 */
(function () {
  'use strict';
  /* ---- which holiday is it ---- */
  /* [America, India], month * 100 + day */
  var MOON = {
    holi:       { 2027: [322, 323], 2028: [310, 311] },
    ugadi:      { 2027: [407, 407], 2028: [326, 327] },
    ganesh:     { 2027: [903, 904], 2028: [823, 823] },
    dasara:     { 2027: [1009, 1009], 2028: [927, 927] },
    diwali:     { 2027: [1028, 1029], 2028: [1017, 1017] }
  };
  /* the nth (or last, -1) weekday of a month */
  function nth(y, mo, dow, n) { var d; if (n < 0) { d = new Date(y, mo, 0); return d.getDate() - (d.getDay() - dow + 7) % 7; } d = new Date(y, mo - 1, 1); return 1 + (dow - d.getDay() + 7) % 7 + (n - 1) * 7; }
  function fest(d, india) {
    var y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate(), n = mo * 100 + da, k, v;
    var FIXED = { 101: 'newyear', 1231: 'newyear', 126: 'tricolor', 815: 'tricolor', 214: 'hearts', 704: 'fourth', 1031: 'halloween', 1224: 'christmas', 1225: 'christmas' };
    for (k in MOON) { v = MOON[k][y]; if (!v) continue; v = v[india ? 1 : 0]; if (n === v) return k; if (k === 'dasara') { var g = Math.round((new Date(y, Math.floor(v / 100) - 1, v % 100) - new Date(y, mo - 1, da)) / 864e5); if (g === 1 || g === 2) return 'bathukamma'; } }
    if (n === (india ? 115 : 114)) return 'sankranti';
    if (FIXED[n]) return FIXED[n];
    if (mo === 5 && da === nth(y, 5, 1, -1)) return 'memorial';
    if (mo === 9 && da === nth(y, 9, 1, 1)) return 'labor';
    if (mo === 11 && da === nth(y, 11, 4, 4)) return 'thanksgiving';
    return null;
  }

  /* ---- the weekend ---- */
  var OUT = ['bike', 'hike', 'kayak', 'trip', 'kite'];
  function weekend(seed, forced) {
    var r = function (n) { var x = Math.sin((seed + n) * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    var a = forced || OUT[Math.floor(r(1) * 5)], b = OUT[(OUT.indexOf(a) + 1 + Math.floor(r(2) * 4)) % 5], eve = forced === 'camp' || (!forced && r(3) < 0.45) ? 'camp' : 'tv';
    if (a === 'camp') { a = 'hike'; b = 'kayak'; }
    if (a === 'trip') b = 'trip';                                                /* a long drive takes the day */
    return [[0, 'sleep'], [7, 'meditate'], [8, r(4) < 0.5 ? 'run' : 'workout'], [9, 'cook'], [9.7, 'eat'], [10.2, a], [13, 'eat'], [14, b], [16, r(5) < 0.5 ? 'lazy' : 'nerd'], [18, 'cook'], [19.5, 'eat'], [20.5, eve], [eve === 'camp' ? 23.5 : 22, eve === 'camp' ? 'sleep' : 'book'], [23.5, eve === 'camp' ? 'sleep' : 'phone']];
  }

  var SAYS = { bike: 'out on his bike', hike: 'hiking', kayak: 'kayaking on the lake', trip: 'on a long drive', camp: 'camping out', kite: 'flying a kite', sparkler: 'lighting sparklers', holi: 'playing Holi', ghost: 'trick-or-treating', grill: 'at the grill' };

  /* ---- drawing helpers, on top of what sky.js hands over ---- */
  var TAU = Math.PI * 2;
  /* a line of small blocks */
  function seg(E, c, a, q, a2, q2, z) { var n = Math.max(1, Math.ceil(Math.max(Math.abs(a2 - a), Math.abs(q2 - q)) / (z * 0.7))); for (var i = 0; i <= n; i++) E.B(c, a + (a2 - a) * i / n - z / 2, q + (q2 - q) * i / n - z / 2, z, z); }
  function ring(E, c, a, q, r, z, turn) { var n = Math.ceil(r * TAU / (z * 0.85)); for (var i = 0; i < n; i++) { var w = i / n * TAU; E.B(c, a + Math.cos(w) * r - z / 2, q + Math.sin(w) * r - z / 2, z, z); } if (turn !== undefined) for (i = 0; i < 2; i++) seg(E, 's', a - Math.cos(turn + i * 1.57) * r * 0.8, q - Math.sin(turn + i * 1.57) * r * 0.8, a + Math.cos(turn + i * 1.57) * r * 0.8, q + Math.sin(turn + i * 1.57) * r * 0.8, 0.35); }
  /* across the ridge, out of sight, and back; inside, his feet are at (5.5, foot) */
  function roam(E, secs, foot, fn) {
    var G = E.G, b = E.b, x = E.x, from = G.s ? -30 : G.left - 70, to = E.W + 30, u = E.calm ? 0.5 : (E.t / secs) % 2, back = u > 1, px = E.calm ? G.mx : back ? to - (u - 1) * (to - from) : from + u * (to - from), py = Math.min(E.ground(px - 8), E.ground(px + 8));
    E.at(px, py - 12 * b); x.save(); x.translate(px, py); x.scale(back ? -1 : 1, 1); x.translate(-E.mx - 5.5 * b, -E.my - foot * b); fn(); x.restore();
  }
  /* a drawing on the near hill, in the landscape's own blocks: q across the scene, one letter per block */
  function put(E, q, art, pal, up, z) {
    z = z || E.G.C; var w = art[0].length, px = Math.round(E.G.at(q) / E.G.C) * E.G.C, py = Math.round(Math.max(E.ground(px - w * z / 2), E.ground(px + w * z / 2), E.ground(px))) + E.G.C - (up || 0) * z;
    px -= Math.floor(w / 2) * z; py -= art.length * z;
    art.forEach(function (row, y) { for (var i = 0; i < w; i++) if (pal[row[i]]) { E.x.fillStyle = E.css(pal[row[i]]); E.x.fillRect(px + i * z, py + y * z, z + 0.3, z + 0.3); } });
    return [px, py];
  }
  function dot(E, c, px, py, w, h, a) { E.x.globalAlpha = a === undefined ? 1 : a; E.x.fillStyle = E.css(typeof c === 'string' ? E.C2[c] : c); E.x.fillRect(px, py, w, h === undefined ? w : h); E.x.globalAlpha = 1; }
  function halo(E, c, px, py, r, a) { var x = E.x, g = x.createRadialGradient(px, py, 0, px, py, r); c = typeof c === 'string' ? E.C2[c] : c; g.addColorStop(0, E.css(c, a)); g.addColorStop(0.45, E.css(c, a * 0.38)); g.addColorStop(1, E.css(c, 0)); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  /* a clay lamp */
  function diya(E, px, py, z, id) {
    var f = E.calm ? 0.5 : 0.5 + 0.5 * Math.sin(E.t * 7 + id * 2.3) * Math.sin(E.t * 3.1 + id), dim = 0.25 + 0.75 * E.night;
    if (E.night > 0.05) halo(E, [255, 190, 90], px, py - z * 2, z * 6, 0.3 * E.night);
    dot(E, [150, 78, 44], px - z * 2, py - z, z * 4, z); dot(E, [186, 104, 60], px - z * 2.5, py - z * 1.6, z * 5, z * 0.7);
    dot(E, [255, 150, 50], px - z * 0.5, py - z * (2.7 + f * 0.5), z, z * (1.1 + f * 0.5), dim); dot(E, [255, 236, 160], px - z * 0.3, py - z * 2.2, z * 0.6, z * 0.6, dim);
  }
  /* rockets: each slot has its own rhythm, place and color; they keep clear of the numbers */
  function fireworks(E, cols, many) {
    if (E.night < 0.35) return; var G = E.G, half = E.up > 0.5 ? E.W * 0.36 : G.sp * 14, midX = E.up > 0.5 ? E.W / 2 : G.cx, midY = E.up > 0.5 ? G.tyUp : G.ty, C = G.C, a = E.night;
    for (var s = 0; s < many; s++) {
      var every = 2.9 + s * 0.41, go = E.t / every + s * 0.37, n = Math.floor(go), k = E.calm ? 0.24 + E.rnd(s + 3) * 0.4 : (go - n), id = n * 31 + s * 7 + 5, R = (G.s ? 26 : 50) * (0.75 + E.rnd(id + 2) * 0.6), px, py, tries = 0;
      do { px = E.rnd(id + tries * 3 + 10) * E.W; py = G.top + E.mix(0.06, 0.6, E.rnd(id + tries * 3 + 11)) * G.bh; tries++; } while (tries < 14 && Math.abs(px - midX) < half + R * 0.5 && Math.abs(py - midY) < (E.up > 0.5 ? E.H * 0.24 : G.sp * 4.2) + R * 0.45);
      if (tries >= 14) { py = G.top + G.bh * 0.07; }
      if (!G.s && E.up < 0.4 && px < G.left && py > G.top + G.bh * 0.12) py = G.top + G.bh * 0.08;
      var c = cols[Math.floor(E.rnd(id + 4) * cols.length)], c2 = cols[Math.floor(E.rnd(id + 5) * cols.length)];
      if (k < 0.24) { var r = k / 0.24, y0 = G.wl + E.cam * 0.13; for (var j = 0; j < 4; j++) dot(E, [255, 226, 170], px, y0 + (py - y0) * E.ease(r) + j * C * 1.6, C * 0.6, C, (1 - j / 4) * 0.8 * a); continue; }
      var f = (k - 0.24) / 0.76, open = 1 - Math.pow(1 - f, 3), arms = 14 + (id % 3) * 4, fade = Math.min(1, 1.5 * (1 - f)) * a;
      if (f < 0.12) halo(E, c, px, py, R, 0.5 * a * (1 - f / 0.12));
      for (var l = 0; l < 3; l++) for (j = 0; j < arms; j++) { var w = j / arms * TAU + l * 0.2, d = R * open * (1 - l * 0.3), tw = E.calm ? 1 : 0.72 + 0.28 * E.rnd(Math.floor(E.t * 10) + j + l * 40); dot(E, l === 1 ? c2 : c, Math.round((px + Math.cos(w) * d) / C) * C, Math.round((py + Math.sin(w) * d + f * f * R * 0.5) / C) * C, C * (l ? 0.75 : 1), undefined, fade * tw); }
      /* its light on the water */
      if (!E.up || E.up < 1) for (j = 0; j < 5; j++) dot(E, c, Math.max(G.left, px) - 14 + E.rnd(id + j) * 28, G.wl + E.cam * 0.13 + C * (2 + j * 1.6), C * 4, C * 0.7, fade * 0.35);
    }
  }
  /* mango leaves and marigolds, hung across the top */
  function toran(E, gold) {
    var G = E.G, C = G.C, y0 = G.top, span = (G.s ? 48 : 110), n = Math.ceil(E.W / span), L1 = E.tm > 0.5 ? [92, 150, 84] : [58, 128, 62], L2 = E.tm > 0.5 ? [64, 112, 62] : [40, 98, 48], M1 = [250, 160, 40], M2 = [255, 204, 70];
    for (var i = 0; i < n; i++) for (var j = 0, m = G.s ? 8 : 11; j < m; j++) {
      var u = j / m, sw = E.calm ? 0 : Math.sin(E.t * 1.1 + i + j * 0.4) * 0.6, px = (i + u) * span + sw, py = y0 + Math.sin(Math.PI * u) * (G.s ? 8 : 18);
      if (gold || j % 3 !== 1) { dot(E, j % 2 ? M1 : M2, px, py, C * 1.5); dot(E, [220, 110, 20], px + C * 0.5, py + C * 0.5, C * 0.5); }
      if (!gold ? j % 3 === 1 || j % 3 === 2 : j === 0) { dot(E, L1, px, py + C * 1.2, C * 1.5, C * 2.6); dot(E, L2, px + C * 0.4, py + C * 3.6, C * 0.8, C * 1.2); }
    }
  }
  /* what falls: snow, leaves, petals */
  function fall(E, cols, many, speed, sway, size) {
    var G = E.G; for (var i = 0; i < many; i++) {
      var v = 0.6 + E.rnd(i + 40) * 0.8, y = E.calm ? E.rnd(i + 60) : (E.t * speed * v / 100 + E.rnd(i + 60)) % 1, px = (E.rnd(i + 50) * (E.W + 60) + Math.sin(E.t * 0.7 * v + i) * sway + (E.calm ? 0 : E.t * 5)) % (E.W + 60) - 30, py = G.top + y * (G.bottom - G.top), z = size * (0.7 + E.rnd(i + 70) * 0.7) * G.C, turn = E.calm ? 1 : Math.abs(Math.cos(E.t * v * 2 + i));
      dot(E, cols[i % cols.length], px, py, z, size > 0.9 ? z * (0.35 + 0.65 * turn) : z, 0.9 * Math.min(1, (1 - y) * 6));
    }
  }
  /* flags wave column by column */
  function flag(E, px, py, art, pal, z, tall) {
    dot(E, 's', px - z, py - tall, z, tall); dot(E, 'y', px - z * 1.2, py - tall - z * 0.6, z * 1.4, z * 0.8);
    art.forEach(function (row, y) { for (var i = 0; i < row.length; i++) { var w = E.calm ? 0 : Math.sin(E.t * 4 - i * 0.7) * z * 0.5 * (i / row.length); dot(E, pal[row[i]], px + i * z, py - tall + y * z + w, z + 0.3, z + 0.3); } });
  }
  var TIR = ['ooooooooooooo', 'ooooooooooooo', 'ooooooooooooo', 'wwwwwwbwwwwww', 'wwwwwbwbwwwww', 'wwwwwwbwwwwww', 'ggggggggggggg', 'ggggggggggggg', 'ggggggggggggg'], TIRC = { o: [255, 153, 51], w: [255, 255, 255], b: [0, 0, 128], g: [19, 136, 8] };
  var USA = ['buburrrrrrr', 'ububwwwwwww', 'buburrrrrrr', 'wwwwwwwwwww', 'rrrrrrrrrrr', 'wwwwwwwwwww', 'rrrrrrrrrrr'], USAC = { b: [36, 48, 116], u: [214, 220, 244], r: [190, 32, 54], w: [250, 250, 252] };
  function kiteAt(E, c, c2, px, py, z, id) {
    var i, w; for (i = 0; i < 5; i++) { w = [1, 3, 5, 3, 1][i]; dot(E, i < 2 ? c : i === 2 ? c2 : c, px - w * z / 2, py + (i - 2) * z, w * z, z + 0.3); }
    dot(E, c2, px - z / 2, py - 2 * z, z, z * 5); for (i = 0; i < 5; i++) dot(E, i % 2 ? c : c2, px - z / 2 + Math.sin(E.t * 3 + i + id) * z * 0.8, py + (3.2 + i * 1.1) * z, z * 0.8, z * 0.8);
  }
  function string(E, a, b, c, d) { var x = E.x; x.strokeStyle = E.css(E.K.ink, 0.55); x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2 + 6, (b + d) / 2 + 26, c, d); x.stroke(); }
  /* little lights along a line of points */
  function lights(E, pts, z, cols) { pts.forEach(function (p, i) { var on = E.calm ? 1 : 0.45 + 0.55 * (Math.sin(E.t * 2.2 + i * 2.1) > -0.2), c = cols[i % cols.length]; if (E.night > 0.1) halo(E, c, p[0], p[1], z * 2.6, 0.24 * E.night * on); dot(E, c, p[0] - z / 2, p[1] - z / 2, z, z, 0.5 + 0.5 * on); }); }
  function houseLights(E, cols) { var G = E.G, C = G.C, y = G.hy + E.cam * 0.13 - 4.4 * C, p = []; for (var i = 0; i < 6; i++) p.push([(G.hx + 0.6 + i * 2) * C, y + (i % 2) * C * 0.5]); lights(E, p, C * 0.8, cols); }
  /* a pattern of colored powder on the ground in front of him */
  function rangoli(E, cols) {
    var G = E.G, C = G.C, h = C / 2, nx = G.s ? 14 : 19, ny = G.s ? 6 : 9, cx = G.mx, cy = G.gy + E.cam * E.NEAR + C * (G.s ? 5 : 9), i, j;
    for (j = -ny; j <= ny; j++) for (i = -nx; i <= nx; i++) {
      var u = i / (nx + 0.5), v = j / (ny + 0.5), d = Math.hypot(u, v), w = Math.atan2(v, u), c = d < 0.13 ? 0 : d < 0.16 + 0.4 * Math.abs(Math.cos(w * 4)) ? 1 : d > 0.6 && d < 0.69 ? 0 : d > 0.74 && d < 0.8 + 0.2 * Math.abs(Math.cos(w * 7)) ? 2 : -1;
      if (c === 1 && d < 0.36 && Math.abs(Math.cos(w * 4)) > 0.75) c = 3; if (c > -1) dot(E, cols[c % cols.length], cx + i * C - h, cy + j * h, C + 0.2, h + 0.2, 0.95);
    }
  }
  var BRIGHT = [[250, 90, 120], [255, 190, 60], [120, 200, 255], [170, 130, 255], [110, 220, 150]];

  /* ---- the outings ---- */
  var act = {
    bike: function (E) {
      roam(E, E.G.s ? 9 : 13, 12.4, function () {
        var B = E.B, w = E.calm ? 0.6 : E.t * 9, pa = Math.cos(w) * 1.3, pb = Math.sin(w) * 1.3, hip = [3.6, 4.6], cr = [5.2, 9.4];
        seg(E, 'p', hip[0], hip[1], cr[0] - pa, cr[1] - pb, 1.2);
        ring(E, 'k', 1, 9.6, 2.6, 0.8, w); ring(E, 'k', 10.6, 9.6, 2.6, 0.8, w);
        seg(E, 'c', 1, 9.6, 3.6, 5.8, 0.6); seg(E, 'c', 3.6, 5.8, 9, 5.4, 0.6); seg(E, 'c', 3.9, 6, 5.2, 9.4, 0.6); seg(E, 'c', 5.2, 9.4, 9.2, 5.6, 0.6); seg(E, 'c', 1, 9.6, 5.2, 9.4, 0.6); seg(E, 'c', 9, 4.4, 10.6, 9.6, 0.6); seg(E, 'k', 9, 4.3, 10, 4, 0.7); B('k', 2.6, 5, 2.4, 0.7);
        seg(E, 'p', hip[0], hip[1], 6.6, 1.8, 2.4); seg(E, 't', 6.8, 2.6, 9.4, 4.2, 0.9); seg(E, 'p', hip[0], hip[1], (hip[0] + cr[0] + pa) / 2 + 1.1, (hip[1] + cr[1] + pb) / 2 - 0.5, 1.4); seg(E, 't', (hip[0] + cr[0] + pa) / 2 + 1.1, (hip[1] + cr[1] + pb) / 2 - 0.5, cr[0] + pa, cr[1] + pb, 1);
        B('t', 6.4, -2, 3.2, 3.2); B('b', 6, -2.8, 4, 1.5); B('b', 6.6, -3.3, 2.6, 0.7); B('k', 9, -0.6, 0.7, 0.6);
        if (E.night > 0) { E.x.globalAlpha = 0.14 * E.night; B('y', 11, 4, 9, 4); E.x.globalAlpha = 1; }
      });
    },
    hike: function (E) {
      roam(E, E.G.s ? 34 : 52, 13, function () {
        var B = E.B, w = E.calm ? 0 : Math.floor(E.t * 3) % 2, y = w ? -0.35 : 0;
        B('p', w ? 3.4 : 4.6, 9.4, 1.8, 3); B('p', w ? 6.4 : 5.4, 9.4, 1.8, 3); B('n', w ? 2.8 : 4.4, 12, 2.4, 1); B('n', w ? 6.6 : 5.4, 12, 2.4, 1);
        B('g', 0.6, 2.8 + y, 3.4, 5.6); B('y', 0.4, 1.8 + y, 3.8, 1.2); B(E.blend(E.C2.g, E.C2.k, 0.35), 0.6, 6 + y, 3.4, 0.6); B('p', 3.4, 3.6 + y, 4.6, 6.2); B('g', 4.2, 3.6 + y, 0.7, 4);
        B('t', 4.2, 0 + y, 3.4, 3.8); B('n', 3, -0.4 + y, 6, 0.8); B('n', 4.2, -1.6 + y, 3.4, 1.3);
        var hx = w ? 9.6 : 8.8; seg(E, 'p', 6.8, 4.8 + y, hx, 6.4, 1.1); B('t', hx - 0.4, 6, 1.1, 1.1); seg(E, 's', hx + 0.2, 4.6, hx + (w ? 1.4 : 0.4), 12.8, 0.5);
      });
    },
    kayak: function (E) {
      /* out on the water, his cushion and sandals left on the hill */
      E.B('v', 2, 12, 9, 1); E.B('n', 12, 12.3, 1.4, 0.7); E.B('n', 14, 12.3, 1.4, 0.7);
      var G = E.G, x = E.x, z = Math.max(G.C * 0.85, E.b * 0.66), u = E.calm ? 0.4 : (E.t / 46) % 2, back = u > 1, k = back ? 2 - u : u, px = G.at(0.31 + 0.36 * E.ease(k)), py = G.wl + E.cam * 0.13 + G.C * 8 + (E.calm ? 0 : Math.sin(E.t * 1.6) * z * 0.3), w = E.calm ? 0.5 : Math.sin(E.t * 2.4), s = E.b; E.at(px, py - 9 * z);
      var B = function (c, a, q, w, h) { dot(E, c, px + a * z * (back ? -1 : 1) - (back ? w * z : 0), py + q * z, w * z + 0.3, h * z + 0.3); };
      for (var i = 0; i < 4; i++) { var f = E.calm ? 0.4 : (E.t * 0.5 + i / 4) % 1; E.x.globalAlpha = 1; dot(E, E.blend(E.K.low, [255, 255, 255], 0.4), px + (back ? 1 : -1) * (8 + f * 9) * z - z, py + (1.2 + i % 2 * 0.9) * z, 3 * z, 0.5 * z, (1 - f) * 0.7); }
      B('t', -1.4, -7.4, 2.8, 3); B('n', -2.4, -8, 4.8, 0.8); B('n', -1.4, -8.8, 2.8, 0.9); B('p', -1.8, -4.4, 3.6, 4); B('y', -1.8, -4, 3.6, 2.2);
      B('y', -9, -0.8, 18, 1.1); B('p', -8, 0, 16, 1.1); B(E.blend(E.C2.p, E.C2.k, 0.4), -6.4, 0.9, 12.8, 0.7);
      for (i = -9; i <= 9; i++) B('n', i * 0.86, -3 - i * w * 0.32, 0.9, 0.55); B('c', -9.4, -3.6 + 9 * w * 0.32, 2, 1.6); B('c', 7.6, -3.6 - 9 * w * 0.32, 2, 1.6);
    },
    trip: function (E) {
      var B = E.B, x = E.x, G = E.G, b = E.b, y0 = 13, go = E.calm ? 0 : E.t * 15, a0 = ((G.s || E.up > 0.02 ? 0 : G.left - 40) - E.mx) / b, a1 = (E.W - E.mx) / b, dark = E.tm > 0.5, i, k;
      var road = dark ? E.blend([58, 60, 80], E.K.near, 0.25) : E.blend([120, 124, 146], E.K.h3, 0.2), leg = E.blend(road, E.K.near, 0.4);
      B(road, a0, y0, a1 - a0, 3); B(E.blend(road, [255, 255, 255], 0.22), a0, y0, a1 - a0, 0.6); B(leg, a0, y0 + 2.8, a1 - a0, 0.8);
      for (i = Math.floor((a0 + go) / 8) - 1; i * 8 - go < a1; i++) { k = Math.max(a0, i * 8 - go); B('y', k, y0 + 1.4, Math.max(0, Math.min(a1, i * 8 - go + 4) - k), 0.5); }
      /* the places he's headed, one after another */
      var TO = ['BIG SUR', 'HAMPI', 'YOSEMITE', 'OOTY', 'TAHOE', 'WARANGAL']; x.font = 'bold ' + (2.3 * b).toFixed(1) + "px 'JetBrains Mono', ui-monospace, monospace"; x.textBaseline = 'alphabetic';
      for (i = Math.floor((a0 + go) / 74) - 1; i * 74 - go < a1; i++) { k = i * 74 - go + 34; var w = TO[((i % 6) + 6) % 6], wide = w.length * 1.4 + 2; if (k < a0 || k > a1) continue; B('s', k + wide / 2 - 0.4, y0 - 8, 0.8, 8); B([24, 104, 62], k, y0 - 12, wide, 4.4); B([236, 244, 238], k + 0.3, y0 - 11.7, wide - 0.6, 0.3); B([236, 244, 238], k + 0.3, y0 - 8.2, wide - 0.6, 0.3); x.fillStyle = 'rgb(240,248,242)'; x.fillText(w, E.mx + (k + 1) * b, E.my + (y0 - 8.95) * b); }
      var van = ['...cccccccccccccccc.....', '.....n..n.....n..n......', '..wwwwwwwwwwwwwwwwww....', '.wgggwggggwggggwggggw...', '.wgggwggggwggggwggggww..', '.wgggwggggwggggwggggwww.', '.wwwwwwwwwwwwwwwwwwwwww.', '.ppppppppppppppppppppppp', 'epppppppppppppppppppppyy', '.ppppppppppppppppppppppp', '...kkk...........kkk....', '...kkk...........kkk....'], bob = E.calm ? 0 : Math.floor(E.t * 5) % 2 * 0.25, a = -6, glass = E.blend(E.K.mid, E.C2.k, dark ? 0.62 : 0.4), P = { c: 'c', n: 'n', w: 'w', g: glass, p: 'p', e: [220, 50, 58], y: [255, 236, 170], k: [34, 35, 50] };
      if (E.night > 0) { x.globalAlpha = 0.14 * E.night; B([255, 244, 200], a + 24, y0 - 5, 11, 4); x.globalAlpha = 1; }
      van.forEach(function (r, y) { for (var i = 0; i < r.length; i++) if (P[r[i]]) B(P[r[i]], a + i, y0 - 12 + y - (y < 10 ? bob : 0), 1, 1); });
      E.ride(E.mx + (a + 8.2) * b, E.my + (y0 - 5.6 - bob) * b, b, true);
      B('r', a + 3, y0 - 13 - bob, 5, 1); B('g', a + 9, y0 - 13.6 - bob, 4, 1.6);
      B('t', a + 16.4, y0 - 9.2 - bob, 2.8, 3.2); B('k', a + 17.4, y0 - 8.4 - bob, 2, 0.7); B('s', a + 4, y0 - 1.5, 1, 1); B('s', a + 18, y0 - 1.5, 1, 1);
      for (i = 0; i < 3; i++) { k = E.calm ? 0.4 : (E.t * 1.4 + i / 3) % 1; x.globalAlpha = (1 - k) * 0.4; B([210, 210, 220], a - 1 - k * 5, y0 - 2 - k * 1.5, 1.2 + k, 1.2 + k); } x.globalAlpha = 1;
    },
    camp: function (E) {
      var B = E.B, x = E.x, t = E.t, i, k, big = E.calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.1) * Math.sin(t * 0.8);
      halo(E, [255, 170, 80], E.mx + 15.4 * E.b, E.my + 9 * E.b, (13 + big * 2) * E.b, 0.12 + 0.4 * E.night);
      for (i = 0; i < 9; i++) { B(E.night > 0.3 ? [232, 178, 84] : 'g', -11.5 - i * 0.62 + 0, 4 + i, 1.4 + i * 1.24, 1); if (i > 2) B(E.night > 0.3 ? [122, 78, 44] : E.blend(E.C2.g, E.C2.k, 0.5), -11.1 - (i - 3) * 0.3, 4 + i, 0.6 + (i - 3) * 0.6, 1); } B('n', -11.2, 2.6, 0.7, 1.6);
      E.seated(); B('n', 12.6, 12, 6, 0.9); B(E.blend(E.C2.n, E.C2.k, 0.3), 13.4, 11.4, 4.4, 0.8);
      for (i = 0; i < 6; i++) { var fh = (2 + E.rnd((E.calm ? 0 : Math.floor(t * 9)) + i * 13) * 2.4) * (1 - Math.abs(i - 2.5) / 4.2) * (1.1 + big * 0.5); B(i % 2 ? 'y' : 'p', 13 + i * 0.86, 11.5 - fh, 0.95, fh); }
      for (i = 0; i < 5; i++) { k = E.calm ? (i + 1) / 6 : (t * 0.35 + i / 5) % 1; x.globalAlpha = (1 - k) * 0.9; B('y', 15 + Math.sin(k * 7 + i * 2) * 1.6, 8 - k * 9, 0.5, 0.5); } x.globalAlpha = 1;
      seg(E, 'n', 10.6, 8.6, 14.4, 6.8, 0.45); B('w', 14, 5.9, 1.3, 1.5); B('p', 9.4, 7, 1.8, 1.6);
    },
    kite: function (E) {
      E.pose(E.POSE.stand, 1, 0); var G = E.G, b = E.b, s = E.calm ? 0 : Math.sin(E.t * 0.6), px = G.at(G.s ? 0.12 : 0.13) + s * G.w * 0.05, py = G.ty + G.sp * 6.1 + (E.calm ? 0 : Math.sin(E.t * 1.3) * 9) + E.cam * 0.1;
      E.B('p', 1.6, 2.6 + s * 0.4, 2.4, 3); E.B('t', 1.2, 1.7 + s * 0.4, 1.4, 1.3); E.B('p', 8.8, 4.6, 1.8, 2.2); E.B('y', 10, 6, 1.8, 2.2); E.B('n', 10.6, 5.4, 0.6, 3.4);
      string(E, E.mx + 1.8 * b, E.my + 2 * b, px, py); kiteAt(E, E.C2.r, E.C2.y, px, py, G.s ? 3 : 5, 0);
    },
    sparkler: function (E) {
      var B = E.B, w = E.calm ? 0.6 : E.t * 2.2, hx = 11.4 + Math.cos(w) * 1.1, hy = -1 + Math.sin(w) * 1.5; halo(E, 'y', E.mx + (hx + 0.6) * E.b, E.my + hy * E.b, 9 * E.b, 0.1 + 0.3 * E.night); E.pose(E.POSE.stand, 1, 0);
      seg(E, 'p', 8.4, 4.8, hx - 1, hy + 3, 1.5); B('t', hx - 1.4, hy + 2, 1.3, 1.3); seg(E, 's', hx - 0.6, hy + 2, hx + 0.6, hy, 0.4); B('p', 2.6, 5, 1.6, 3.4);
      for (var i = 0; i < 14; i++) { var r = E.calm ? i % 4 : E.rnd(Math.floor(E.t * 14) * 3 + i * 7) * 3.6, a = i / 14 * TAU + (E.calm ? 0 : E.rnd(Math.floor(E.t * 14) + i)); B(i % 3 ? 'y' : 'w', hx + 0.6 + Math.cos(a) * r, hy + Math.sin(a) * r, 0.6, 0.6); } B('w', hx + 0.2, hy - 0.4, 1, 1);
    },
    holi: function (E) {
      var B = E.B, t = E.t, i, k, n = E.calm ? 1 : Math.floor(t / 1.8), f = E.calm ? 0.5 : t / 1.8 - n, c = BRIGHT[n % 5]; E.pose(E.POSE.stand, 1, 0);
      [[4, 5, 0], [7, 7, 1], [6, 9, 2], [8, 5, 3], [5, 2, 4], [7, 1, 0], [4, 8, 1], [6, 6, 4]].forEach(function (q) { B(BRIGHT[q[2]], q[0], q[1], 1.2, 1.1); });
      var up = E.ease(Math.min(1, f * 3)); seg(E, 'p', 8.4, 4.8, 10.6, 5.6 - up * 4.4, 1.4); B('t', 10.2, 4.6 - up * 4.4, 1.4, 1.3); seg(E, 'p', 3.6, 4.8, 2, 7, 1.4); B('n', -5, 11, 3.4, 2); B(c, -4.8, 10.4, 3, 0.9);
      if (f > 0.25) for (i = 0; i < 26; i++) { k = (f - 0.25) / 0.75; var a = -1.2 + E.rnd(i + n) * 1.5, r = (3 + E.rnd(i * 3 + n) * 11) * (1 - Math.pow(1 - k, 2.4)); E.x.globalAlpha = (1 - k) * 0.85; B(c, 11 + Math.cos(a) * r, 1 + Math.sin(a) * r + k * k * 3, 0.8 + E.rnd(i) * 0.9, 0.8 + E.rnd(i) * 0.9); } E.x.globalAlpha = 1;
    },
    ghost: function (E) {
      /* a sheet with two holes, and a pumpkin for the sweets */
      var side = E.calm ? 0 : Math.sin(E.t * 0.3) * 7, B = function (c, a, q, w, h) { E.B(c, a + side, q, w, h); }, hop = E.calm ? 0 : Math.abs(Math.sin(E.t * 3)) * 0.6, S = E.tm > 0.5 ? [226, 230, 244] : [250, 251, 255], D2 = E.blend(S, E.K.h3, 0.25);
      if (E.tm <= 0.5) { B(E.blend(E.C2.s, S, 0.3), 3.4, -0.6 - hop, 6.2, 12); }
      B(S, 4.6, -1 - hop, 4, 1); B(S, 3.8, 0 - hop, 5.6, 3); B(S, 3, 3 - hop, 7.2, 5); B(S, 2.4, 7 - hop, 8.4, 4.6); for (var i = 0; i < 4; i++) B(i % 2 ? D2 : S, 2.4 + i * 2.1, 11.4 - hop, 2.1, 1 + (i % 2) * 0.6); B(D2, 8.8, 3 - hop, 0.9, 8);
      B('k', 5, 1.4 - hop, 1.1, 1.5); B('k', 7.3, 1.4 - hop, 1.1, 1.5); B('t', 3.6, 12.4, 2, 0.7); B('t', 7.4, 12.4, 2, 0.7);
      B('p', 11, 7.4 - hop, 3.6, 3); B(E.blend(E.C2.p, E.C2.k, 0.3), 12.4, 7.4 - hop, 0.6, 3); B('k', 11.6, 8.4 - hop, 0.6, 0.6); B('k', 13.4, 8.4 - hop, 0.6, 0.6); B('k', 11.8, 6.2 - hop, 2, 0.5); B(S, 10, 6 - hop, 1.6, 1.6);
    }
  };
  act.grill = function (E) {
    var B = E.B, t = E.t, i, k; E.pose(E.POSE.stand, 1, 0); B('w', 4.6, 5.4, 3.8, 4); B('r', 5, 6.4, 3, 0.5); B('b', 3.6, -0.6, 6, 1.4); B('b', 8.6, 0.4, 2.4, 0.6);
    E.glow('p', 9, 1, 11, 9, 0.1); B('k', 11, 6.4, 8, 2.6); B('k', 11.8, 9, 6.4, 0.9); seg(E, 'k', 12.4, 9.6, 11.6, 12.8, 0.6); seg(E, 'k', 17.6, 9.6, 18.4, 12.8, 0.6); B('s', 10.8, 6, 8.4, 0.5); [12, 14, 16].forEach(function (a, i) { B(i === 1 ? 'n' : 'r', a, 5.2, 1.5, 0.9); }); var f = E.calm ? 0.3 : Math.sin(t * 2) * 0.5; seg(E, 'p', 8.4, 5, 10, 5.4, 1.2); seg(E, 's', 10, 5.4, 13, 4.6 + f, 0.5);
    for (i = 0; i < 5; i++) { k = E.calm ? (i + 1) / 6 : (t * 0.28 + i / 5) % 1; E.x.globalAlpha = Math.sin(Math.PI * k) * 0.45; B(E.blend(E.K.low, [255, 255, 255], 0.4), 13 + i % 3 + Math.sin(k * 5 + i) * 1.4, 4.4 - k * 9, 1.2 + k * 1.6, 1.2 + k * 1.2); } E.x.globalAlpha = 1;
  };

  /* ---- the holidays: hi is the greeting, off a day without work, plan what he does then, and what the hill wears ---- */
  var PINE = ['.......y.......', '......yyy......', '.......g.......', '......ggg......', '.....ggggg.....', '....gggghgg....', '......ggg......', '.....ghggg.....', '....ggggggg....', '...ggggghggg...', '.....ggggg.....', '....gghgggg....', '...gggggggghg..', '..ggggghggggg..', '.gghgggggggggg.', '......nnn......', '......nnn......', '..r.bb....yyy..', '.rrrbb.cc.yyy..'];
  var GANA = ['.......o.......', '......ooo......', '.....ooroo.....', '....ooooooo....', '.hhhhbbrbbhhhh.', 'hiiihbbrbbhiiih', 'hiiidkbbbkdiiih', 'hiiidbbbbbdiiih', '.hhhdbbbbbdhhh.', '..hh.wdbdw.hh..', '.....dbbd...bb.', '.bb..dbbdbb.bb.', '.bbb.dbdbbbbbb.', '..byyobdobbbb..', '..bbbbdooobbyy.', '....bdobobbbyy.', '..rrrbbbbbbrrr.', '.bbrrrrrrrrrbb.', '.bbbbrrrrrbbbb.', 'ooooooooooooooo'];
  var STACK = ['.....y.....', '....yyy....', '....ppp....', '...ooooo...', '...yyyyy...', '..rrrrrrr..', '..yyyyyyy..', '.ppppppppp.', '.ooooooooo.', 'yyyyyyyyyyy', 'rrrrrrrrrrr', 'ggggggggggg'];
  var PUMP = ['.....gg...', '...oogoo..', '.oOoooOoo.', 'oOooooooOo', 'okkooookko', 'okooooooko', 'oooookoooo', 'okokokokoo', 'ookkkkkkoo', '.oooooooo.'];
  var FEST = {
    newyear: { hi: 'happy new year', off: 1, plan: [[21, 24, 'sparkler'], [0, 0.6, 'sparkler']], back: function (E) { fireworks(E, BRIGHT.concat([[255, 240, 200]]), E.G.s ? 4 : 7); houseLights(E, BRIGHT); if (E.night < 0.35) fall(E, BRIGHT, E.G.s ? 18 : 40, 5, 14, 0.7); } },
    sankranti: { hi: 'happy sankranti', off: 1, plan: [[9, 17, 'kite']], back: function (E) {
      var G = E.G, at = G.s ? [[0.62, 0.62, 0.8], [0.3, 0.1]] : [[0.04, 0.53, 0.1], [0.96, 0.44, 0.9], [0.63, 0.55, 0.78], [0.3, 0.08], [0.76, 0.07], [0.97, 0.22]];
      at.forEach(function (q, i) { var s = E.calm ? 0 : Math.sin(E.t * (0.4 + i * 0.07) + i * 2), px = G.at(q[0]) + s * 22, py = G.top + G.bh * q[1] + (E.calm ? 0 : Math.cos(E.t * 0.9 + i) * 10); if (q[2]) string(E, G.at(q[2]), E.ground(G.at(q[2])), px, py); kiteAt(E, BRIGHT[i % 5], BRIGHT[(i + 2) % 5], px, py, G.s ? 2.4 : 4, i); });
      rangoli(E, [[255, 255, 255], [250, 90, 120], [255, 190, 60]]); } },
    tricolor: { hi: 'jai hind', off: 1, back: function (E) {
      var G = E.G, C = G.C, fx = G.at(G.s ? 0.13 : 0.12); flag(E, fx + C * 3, G.far[E.clamp(Math.round(fx / C), 0, G.cols - 1)] + E.cam * 0.08 - C * 7, TIR, TIRC, C * 0.5, C * 8);
      fall(E, [TIRC.o, TIRC.w, TIRC.g], G.s ? 18 : 42, 5, 16, 1); }, front: function (E) { var G = E.G, px = G.at(0.17); flag(E, px, E.ground(px), TIR, TIRC, G.C * 0.95, G.C * 22); } },
    hearts: { hi: "happy valentine's", back: function (E) {
      var G = E.G, C = G.C, H1 = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], n = G.s ? 5 : 9; for (var i = 0; i < n; i++) { var k = E.calm ? (i + 1) / (n + 1) : (E.t * 0.055 + i / n) % 1, px = (G.hx + 6) * C + Math.sin(k * 7 + i) * 26 * (0.3 + k) - k * G.w * 0.2 * (i % 3 - 0.6), py = G.hy - 9 * C + E.cam * 0.13 - k * G.bh * 0.62, z = C * (0.5 + 0.4 * (i % 3) / 2), c = [[240, 80, 120], [255, 140, 170], [220, 50, 90]][i % 3]; H1.forEach(function (r, y) { for (var j = 0; j < 5; j++) if (r[j] === 'r') dot(E, c, px + (j - 2.5) * z, py + y * z, z + 0.3, z + 0.3, Math.min(1, k * 8, (1 - k) * 3)); }); } houseLights(E, [[255, 130, 160]]); } },
    holi: { hi: 'happy holi', off: 1, plan: [[9, 13, 'holi']], back: function (E) {
      var G = E.G, C = G.C; for (var s = 0; s < (G.s ? 4 : 7); s++) { var go = E.t / (4 + s * 0.6) + s * 0.31, n = Math.floor(go), k = E.calm ? 0.35 : go - n, id = n * 17 + s, c = BRIGHT[(n + s) % 5], px = G.at(0.04 + 0.92 * E.rnd(id)), py = E.ground(px); if (Math.abs(px - G.mx) < E.b * 12) continue; for (var i = 0; i < 34; i++) { var a = -Math.PI * (0.15 + 0.7 * E.rnd(i + id)), r = (G.s ? 34 : 78) * E.rnd(i * 3 + id) * (1 - Math.pow(1 - k, 3)); dot(E, c, Math.round((px + Math.cos(a) * r) / C) * C, Math.round((py + Math.sin(a) * r + k * k * 20) / C) * C, C * (1 + E.rnd(i) * 1.4), undefined, Math.pow(1 - k, 1.1) * 0.75); } }
      for (i = 0; i < (G.s ? 26 : 70); i++) { px = G.at(E.rnd(i + 200)); dot(E, BRIGHT[i % 5], px, E.ground(px) + C * (1 + E.rnd(i + 210) * 16), C * (1 + (i % 3)), C * 0.8, 0.75); } } },
    ugadi: { hi: 'happy ugadi', off: 1, plan: [[9, 11, 'cook']], front: function (E) { toran(E); rangoli(E, [[255, 255, 255], [255, 190, 60], [110, 200, 120], [250, 90, 120]]);
      /* the pot with mango leaves and a coconut */
      put(E, 0.17, ['......n......', '.....nNn.....', '.g...nNn...g.', '.gg.gnnng.gg.', '..gg.gng.gg..', '...ggggggg...', '....yyyyy....', '....ooooo....', '..ooooooooo..', '.oowoorooWoo.', '.ooooorooooo.', '.oowoorooWoo.', '..ooooooooo..', '...ooooooo...', '....yyyyy....'], { n: [142, 92, 56], N: [176, 124, 82], g: [66, 146, 66], o: [206, 132, 50], r: [200, 44, 44], y: [240, 190, 90], w: [250, 226, 160], W: [250, 226, 160] }, 0, E.G.C * 1.25); } },
    memorial: { hi: 'memorial day', off: 1, front: function (E) { var G = E.G; [0.07, 0.15, 0.23, 0.72, 0.8].forEach(function (q, i) { var px = G.at(q); flag(E, px, E.ground(px) + G.C, USA, USAC, G.C * 0.62, G.C * 9); }); } },
    fourth: { hi: 'happy 4th of july', off: 1, plan: [[16, 19, 'grill'], [20.6, 23, 'sparkler']], back: function (E) { fireworks(E, [[240, 70, 90], [250, 250, 255], [110, 150, 255]], E.G.s ? 4 : 7); }, front: function (E) { var G = E.G, px = G.at(0.15); flag(E, px, E.ground(px) + G.C, USA, USAC, G.C * 1.2, G.C * 21); } },
    labor: { hi: 'happy labor day', off: 1, plan: [[11, 14, 'grill'], [14, 18, 'lazy']], back: function (E) { houseLights(E, [[255, 210, 120]]); } },
    ganesh: { hi: 'happy vinayaka chavithi', off: 1, plan: [[9, 11, 'meditate']], front: function (E) {
      /* a clay Ganesha under his canopy, by the lake where he will go home */
      var G = E.G, C = G.C, q = G.s ? 0.17 : 0.16, z = C * (G.s ? 1 : 1), px = G.at(q), py = E.ground(px) + C, w = 13 * z, i, k;
      if (E.night > 0) halo(E, [255, 200, 110], px, py - 14 * z, 22 * z, 0.3 * E.night);
      dot(E, [150, 60, 40], px - w, py - 2 * z, w * 2 + z, 2 * z); dot(E, [214, 150, 60], px - w, py - 2 * z, w * 2 + z, z * 0.6); [-12, 12].forEach(function (a) { dot(E, [214, 150, 60], px + a * z, py - 25 * z, z, 23 * z); for (i = 0; i < 7; i++) dot(E, i % 2 ? [250, 160, 40] : [255, 210, 80], px + a * z - z * 0.4, py - (24 - i * 3) * z, z * 1.8, z * 1.4); });
      for (i = 0; i < 9; i++) { dot(E, i % 2 ? [250, 226, 160] : [206, 52, 60], px - w + i * (w * 2 + z) / 9, py - 27 * z, (w * 2 + z) / 9 + 0.4, 3 * z); dot(E, i % 2 ? [250, 226, 160] : [206, 52, 60], px - w + (i + 0.2) * (w * 2 + z) / 9, py - 24 * z, (w * 2 + z) / 15, z); } dot(E, [214, 150, 60], px - 3 * z, py - 29 * z, 7 * z, 2 * z);
      put(E, q, GANA, { o: [236, 184, 74], r: [206, 52, 60], b: [222, 164, 112], d: [150, 94, 58], h: [178, 116, 74], i: [226, 172, 128], k: [60, 36, 30], w: [252, 246, 232], y: [255, 236, 170] }, 2, z);
      diya(E, px - 9.5 * z, py - 2 * z, z * 0.8, 1); diya(E, px + 10 * z, py - 2 * z, z * 0.8, 2); rangoli(E, [[255, 255, 255], [250, 160, 40], [250, 90, 120]]); }, back: function (E) { houseLights(E, [[255, 200, 100], [250, 90, 120]]); } },
    bathukamma: { hi: 'happy bathukamma', off: 1, back: function (E) {
      /* flower towers set afloat */
      var G = E.G, C = G.C, P = { y: [255, 200, 50], p: [220, 90, 170], o: [250, 140, 50], r: [214, 50, 80], g: [70, 130, 70] };
      [[0.36, 9], [0.45, 6], [0.56, 9], [0.63, 5], [0.7, 8]].forEach(function (q, i) { if (G.s && i % 2) return; var z = C * (0.7 + (q[1] - 5) * 0.05), px = G.at(q[0]) + (E.calm ? 0 : Math.sin(E.t * 0.2 + i * 2) * 12), py = G.wl + E.cam * 0.13 + q[1] * C + (E.calm ? 0 : Math.sin(E.t * 1.3 + i) * z * 0.4); if (E.night > 0) halo(E, [255, 190, 90], px, py - 5 * z, 11 * z, 0.26 * E.night); STACK.forEach(function (r, y) { for (var j = 0; j < 11; j++) if (P[r[j]]) dot(E, P[r[j]], px + (j - 5.5) * z, py - (12 - y) * z, z + 0.3, z + 0.3); }); dot(E, [255, 236, 160], px - z * 0.4, py - 13.4 * z, z * 0.8, z * 1.3); }); },
      front: function (E) { put(E, 0.17, STACK, { y: [255, 200, 50], p: [220, 90, 170], o: [250, 140, 50], r: [214, 50, 80], g: [70, 130, 70] }, 0, E.G.C * 1.5); rangoli(E, [[255, 200, 50], [220, 90, 170], [255, 255, 255]]); } },
    dasara: { hi: 'happy dasara', off: 1, back: function (E) { fall(E, [[240, 190, 70], [214, 156, 50], [250, 214, 110]], E.G.s ? 16 : 36, 4, 22, 1.1); houseLights(E, [[255, 200, 100]]); }, front: function (E) { toran(E, true); rangoli(E, [[255, 190, 60], [250, 120, 50], [255, 255, 255]]); } },
    diwali: { hi: 'happy diwali', off: 1, plan: [[18.5, 22, 'sparkler']], back: function (E) { fireworks(E, [[255, 200, 90], [255, 120, 90], [255, 240, 190], [190, 140, 255], [120, 230, 180]], E.G.s ? 3 : 6); houseLights(E, [[255, 200, 90], [250, 90, 120], [110, 220, 150]]); },
      front: function (E) { var G = E.G; toran(E, true); rangoli(E, [[250, 90, 150], [255, 190, 60], [255, 255, 255], [120, 120, 255]]); (G.s ? [0.06, 0.16, 0.26, 0.7, 0.8] : [0.05, 0.11, 0.17, 0.23, 0.29, 0.66, 0.72, 0.78, 0.84]).forEach(function (q, i) { var px = G.at(q); diya(E, px, E.ground(px) + G.C, G.C * 0.95, i); }); } },
    halloween: { hi: 'happy halloween', plan: [[17, 21, 'ghost']], back: function (E) {
      var G = E.G, C = G.C, W2 = [['#.......#', '##.#.#.##', '#########', '.#.###.#.'], ['...#.#...', '..#####..', '#########', '##.###.##']]; for (var i = 0; i < (G.s ? 4 : 8); i++) { var k = E.calm ? (i + 0.5) / 8 : (E.t * (0.035 + E.rnd(i) * 0.02) + E.rnd(i + 9)) % 1, px = (i % 2 ? k : 1 - k) * (E.W + 80) - 40, py = G.top + G.bh * (0.1 + 0.5 * E.rnd(i + 20)) + Math.sin(k * 20 + i) * 14, z = C * (0.5 + 0.25 * (i % 3)) * (G.s ? 0.9 : 0.8), a = W2[E.calm ? 0 : Math.floor(E.t * 7 + i) % 2]; a.forEach(function (r, y) { for (var j = 0; j < 9; j++) if (r[j] === '#') dot(E, E.tm > 0.5 ? [112, 92, 150] : [66, 52, 92], px + j * z, py + y * z, z + 0.3, z + 0.3); }); } },
      front: function (E) { var G = E.G, on = 0.35 + 0.65 * E.night, c = E.blend([70, 34, 20], [255, 214, 90], on); [[0.13, 1.3], [0.23, 0.9], [0.74, 1.05]].forEach(function (q, i) { var px = G.at(q[0]), z = G.C * q[1], f = E.calm ? 1 : 0.85 + 0.15 * Math.sin(E.t * 8 + i * 3); if (E.night > 0) halo(E, [255, 160, 60], px, E.ground(px) - 5 * z, 12 * z, 0.3 * E.night * f); put(E, q[0], PUMP, { g: [80, 120, 60], o: [240, 130, 40], O: [206, 100, 28], k: c }, 0, z); }); } },
    thanksgiving: { hi: 'happy thanksgiving', off: 1, plan: [[13, 15, 'cook'], [15, 17.5, 'eat']], back: function (E) { fall(E, [[214, 110, 40], [190, 60, 40], [236, 170, 60], [150, 86, 44]], E.G.s ? 20 : 46, 4, 26, 1.3); },
      front: function (E) { var G = E.G, k = E.calm ? 0.2 : (E.t / 40) % 2, back = k > 1, q = 0.03 + 0.24 * (back ? 2 - k : k), step = E.calm ? 0 : Math.floor(E.t * 4) % 2, art = ['.rr.......', 'oRRo......', 'RyyRo..n..', 'oRyyRo.nn.', 'RyRnnnnny.', '.onnnnnnr.', '..nnnnnn..', '...nnnn...', step ? '...y..y...' : '....yy....']; if (back) art = art.map(function (r) { return r.split('').reverse().join(''); }); put(E, q, art, { r: [206, 52, 50], o: [214, 110, 40], R: [170, 60, 40], y: [240, 180, 70], n: [120, 78, 54] }, 0, G.C * 1.2); put(E, 0.75, PUMP.map(function (r) { return r.replace(/k/g, 'o'); }), { g: [80, 120, 60], o: [232, 130, 50], O: [200, 100, 34] }, 0, G.C); } },
    christmas: { hi: 'merry christmas', off: 1, hat: 1, back: function (E) {
      var G = E.G, C = G.C, k = E.calm ? 0.62 : (E.t / 34) % 1.6; houseLights(E, [[240, 70, 80], [90, 210, 120], [255, 210, 90]]);
      if (E.night > 0.2 && k < 1) { var z = C * (G.s ? 0.7 : 0.62), art = ['........................rr..', '..d..d....d..d....d..d..rrw.', '.ddd.....ddd.....ddd...rrr..', 'ddddd...ddddd...ddddd.srrrrs', 'd...d...d...d...d...d.sssss.'], P = { d: E.tm > 0.5 ? [186, 140, 110] : [120, 80, 56], r: [214, 50, 60], w: [250, 250, 255], s: [230, 180, 80] }, px = E.W + 60 - k * (E.W + 260), py = G.top + G.bh * 0.12 + Math.sin(k * 9) * 12; art.forEach(function (r, y) { for (var j = 0; j < r.length; j++) if (P[r[j]]) dot(E, P[r[j]], px + j * z, py + y * z, z + 0.3, z + 0.3, E.night); }); }
      fall(E, [E.tm > 0.5 ? [226, 232, 250] : [255, 255, 255]], G.s ? 40 : 140, 6, 12, 0.72); },
      front: function (E) { var G = E.G, z = G.C * (G.s ? 1.1 : 1.35), o = put(E, 0.15, PINE, { y: [255, 214, 90], g: E.tm > 0.5 ? [50, 110, 74] : [44, 118, 74], h: E.tm > 0.5 ? [74, 140, 96] : [74, 150, 98], n: [120, 78, 54], r: [214, 50, 60], b: [70, 110, 220], c: [130, 210, 200] }, 0, z); lights(E, [[7, 4], [6, 5], [8, 7], [6, 8.5], [9, 9], [5, 12], [8, 12], [11, 13], [4, 14], [7, 14]].map(function (q) { return [o[0] + (q[0] + 0.5) * z, o[1] + q[1] * z]; }), z * 0.9, [[250, 80, 90], [255, 220, 110], [110, 180, 255], [230, 140, 255]]); if (E.night > 0) halo(E, [255, 220, 120], o[0] + 7.5 * z, o[1] + z, 7 * z, 0.3 * E.night); } }
  };
  function hat(E) { E.B('r', 4.6, -1.6, 4, 1.6, 1); E.B('r', 5.6, -2.8, 3, 1.4, 1); E.B('r', 7.6, -3.2, 2, 1, 1); E.B('w', 3.9, -0.4, 5.2, 1, 1); E.B('w', 9.2, -3, 1.2, 1.2, 1); }

  window.SkyDays = { fest: fest, FEST: FEST, weekend: weekend, OUT: OUT.concat('camp'), SAYS: SAYS, act: act, hat: hat };
})();
