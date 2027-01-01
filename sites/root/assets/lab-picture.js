/* lab-picture.js: a small picture of the lab that moves only when the lab reports.
 *
 * The monk is the collector. He goes up the shelves, each service answers with its lamp, and
 * the answers go out through the wall and land on this page: one replay on arrival, then one
 * per new report. status.js hands over every feed it reads, and nothing else is asked for.
 *
 * Every position follows from one time, t, so pausing, resizing and skipped frames all land
 * in the right place. Off screen it halts, and with reduced motion it shows one still frame.
 */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', DOWN = 760;   /* ms from the roof to the Mac Mini */
  var VITALS = [['blue', 'cpu_pct'], ['mauve', 'gpu'], ['teal', 'mem_pct'], ['green', 'disk_pct'], ['peach', 'backup']];
  var SAYS = { operational: 'all systems operational', degraded: 'degraded performance', outage: 'service disruption' };

  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var mix = function (a, b, k) { return a + (b - a) * k; };
  var out = function (k) { k = 1 - clamp(k); return 1 - k * k * k; };
  var both = function (k) { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; };
  var calm = function () {
    return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduced';
  };
  function el(tag, cls, parent, at) {
    var n = document.createElementNS(NS, tag);
    if (cls) n.setAttribute('class', cls);
    for (var k in at) n.setAttribute(k, at[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* write an attribute only when it changes */
  function put(n, k, v) { var c = n.__c || (n.__c = {}); if (c[k] !== v) { c[k] = v; n.setAttribute(k, v); } }
  function word(n, s) { if (n.__w !== s) { n.__w = s; n.textContent = s; } }
  function place(n, x, y, s) { put(n, 'transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')' + (s === undefined ? '' : ' scale(' + s.toFixed(3) + ')')); }

  /* a smooth climb through [time, y] marks that never swings back */
  function climb(m) {
    var n = m.length, d = [], s = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (m[i + 1][1] - m[i][1]) / (m[i + 1][0] - m[i][0]);
    s[0] = 0; s[n - 1] = 0;
    for (i = 1; i < n - 1; i++) s[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return function (t) {
      if (t <= m[0][0]) return m[0][1];
      if (t >= m[n - 1][0]) return m[n - 1][1];
      for (var i = 0; t > m[i + 1][0]; i++);
      var h = m[i + 1][0] - m[i][0], k = (t - m[i][0]) / h, a = k * k, b = a * k;
      return (2 * b - 3 * a + 1) * m[i][1] + (b - 2 * a + k) * h * s[i] + (3 * a - 2 * b) * m[i + 1][1] + (b - a) * h * s[i + 1];
    };
  }

  window.LabPicture = function (box) {
    var svg, G = {}, P = {}, T = 0, t = Infinity, W = 0, F = 0;
    var now = null, was = null, wait = null, stale = false;
    var run = false, held = false, seen = false, raf = 0, last = 0, first = true;

    box.className = 'pic';
    var say = document.createElement('p'), btn = document.createElement('button'), bar = document.createElement('div');
    say.className = 'pic__say'; btn.className = 'pic__btn'; btn.type = 'button'; bar.className = 'pic__bar';
    bar.appendChild(say); bar.appendChild(btn);

    /* what the feed says, as one flat list of services */
    function read(d) {
      var list = [], rows = [];
      d.categories.forEach(function (c) {
        var r = { id: c.id, label: c.label, from: list.length, n: c.services.length, mac: c.id === 'agents' };
        rows.push(r);
        c.services.forEach(function (s) { list.push({ label: s.label, state: s.state }); });
      });
      var h = d.host || {};
      return { list: list, rows: rows, key: rows.map(function (r) { return r.label + r.n; }).join(), at: d.generated_at,
        word: SAYS[d.summary.state] || d.summary.state, state: d.summary.state,
        vit: VITALS.map(function (v) { var x = h[v[1]]; return x == null ? null : typeof x === 'number' ? x : x.util_pct != null ? x.util_pct : x.used_pct; }) };
    }

    /* ---- the drawing ---- */
    function build() {
      if (!now || !W) return;
      var shelves = now.rows.filter(function (r) { return !r.mac; }), mac = now.rows.filter(function (r) { return r.mac; })[0];
      var most = Math.max.apply(null, shelves.map(function (r) { return r.n; }).concat(5));
      var long = Math.max.apply(null, shelves.map(function (r) { return r.label.length; }));
      var fs = F, small = W < fs * 46, need = function (f) { var k = f / 13; return long * f * 0.6 + (11 + 16 * most + 8 + 10 + 39 + 30) * k; };
      while (small && fs > 9 && need(fs) > W) fs -= 0.5;
      var k = fs / 13, w = small ? W : Math.min(W, 800 * k);
      G = { k: k, small: small, w: w, lamp: 16 * k, row: 20 * k, px: 3 * k };
      G.x = long * fs * 0.6 + 11 * k;                                     /* the case */
      G.cw = 16 * k * most + 8 * k;
      G.top = (small ? 138 : 64) * k;
      G.base = 34 * k;
      G.floor = G.top + 6 * k + G.row * shelves.length + G.base;
      G.col = G.x + G.cw + 10 * k;                                        /* where the monk goes up and down */
      G.h = G.floor + (mac ? 21 : 6) * k;

      if (svg) box.removeChild(svg);                                      /* the button stays, and keeps its focus */
      svg = el('svg', 'pic__svg', null, { viewBox: '0 0 ' + W.toFixed(1) + ' ' + G.h.toFixed(1), width: W.toFixed(1), height: G.h.toFixed(1), role: 'img', 'font-size': fs });
      svg.setAttribute('aria-label',
        'The lab as a tower with one lamp per service. A small monk goes up the shelves, each service answers with its lamp, and he sends the answers out to this page.');
      box.insertBefore(svg, box.firstChild);
      if (!bar.parentNode) box.appendChild(bar);
      P = { lamps: [], tokens: [], page: [], bars: [], names: [] };

      /* the wall and the page */
      var pg = P.pg = el('g', 'pic__page', svg);
      if (small) {
        G.pw = w - 1; G.pX = 0.5; G.pY = 0.5; G.ph = 58 * k; G.wall = 86 * k;
        el('path', 'pic__wall', svg, { d: 'M0 ' + G.wall + 'H' + (w * 0.5 - 14 * k) + 'M' + (w * 0.5 + 14 * k) + ' ' + G.wall + 'H' + w });
        el('text', 'pic__sub', svg, { x: 0, y: G.wall - 7 * k }).textContent = 'internet';
        el('text', 'pic__sub', svg, { x: 0, y: G.wall + 16 * k }).textContent = 'home network';
        G.gate = [w * 0.5, G.wall];
      } else {
        G.pw = Math.min(230 * k, w * 0.32); G.pX = w - G.pw - 1; G.pY = 10 * k; G.ph = G.floor - 10 * k;
        G.wall = mix(G.col + 72 * k, G.pX, 0.52); G.gate = [G.wall, 27 * k];
        el('path', 'pic__wall', svg, { d: 'M' + G.wall + ' 0V' + (G.gate[1] - 14 * k) + 'M' + G.wall + ' ' + (G.gate[1] + 14 * k) + 'V' + G.floor });
        el('text', 'pic__sub', svg, { x: G.wall - 8 * k, y: G.floor - 6 * k, 'text-anchor': 'end' }).textContent = G.wall - G.col > 160 * k ? 'home network' : 'home';
        el('text', 'pic__sub', svg, { x: G.wall + 8 * k, y: G.floor - 6 * k }).textContent = G.pX - G.wall > 112 * k ? 'internet' : '';
      }
      /* outward only: two small arrows at the opening */
      var a = 3.5 * k, arrow = small ? 'M' + -a + ' ' + a / 2 + 'L0 ' + -a / 2 + 'L' + a + ' ' + a / 2 : 'M' + -a / 2 + ' ' + -a + 'L' + a / 2 + ' 0L' + -a / 2 + ' ' + a;
      [-1, 1].forEach(function (s) { place(el('path', 'pic__out', svg, { d: arrow }), G.gate[0] + (small ? 0 : s * 3 * k), G.gate[1] + (small ? s * 3 * k : 0)); });

      el('rect', 'pic__card', pg, { x: G.pX, y: G.pY, width: G.pw, height: G.ph, rx: 8 * k });
      el('path', 'pic__line', pg, { d: 'M' + G.pX + ' ' + (G.pY + 28 * k) + 'h' + G.pw });
      P.head = dot(pg, 8 * k, G.pX + 14 * k, G.pY + 14.5 * k);
      P.word = el('text', 'pic__word', pg, { x: G.pX + 25 * k, y: G.pY + 19 * k });
      var X = G.pX + 14 * k, Y0 = G.pY + 43 * k, gap = (G.ph - 48 * k) / now.rows.length;
      var one = Math.min(9 * k, (G.pw - 28 * k) / (now.list.length + now.rows.length * 0.7));
      now.rows.forEach(function (r, i) {
        if (!small) el('path', 'pic__stub', pg, { d: 'M' + X + ' ' + (Y0 + i * gap + 3 * k) + 'h' + r.label.length * 5.2 * k });
        for (var j = 0; j < r.n; j++) {
          var x = small ? X : G.pX + G.pw - 18 * k - (r.n - 1 - j) * 11 * k, y = small ? Y0 : Y0 + i * gap + 3 * k;
          if (small) X += one;
          P.page.push(dot(pg, small ? Math.min(6 * k, one * 0.72) : 7 * k, x, y));
        }
        if (small) X += one * 0.7;
      });

      /* the tower */
      var tw = el('g', '', svg);
      el('rect', 'pic__case', tw, { x: G.x, y: G.top, width: G.cw, height: G.floor - G.top, rx: 5 * k });
      el('path', 'pic__line', tw, { d: 'M' + G.x + ' ' + (G.floor - G.base) + 'h' + G.cw });
      el('path', 'pic__floor', svg, { d: 'M0 ' + G.floor + 'H' + (small ? w : G.wall) });
      shelves.forEach(function (r, i) { r.y = G.top + 6 * k + G.row * (i + 0.5); });
      if (mac) {
        mac.y = G.floor - 7 * k; mac.x = G.col + 7 * k;
        el('rect', 'pic__case', tw, { x: G.col, y: G.floor - 14 * k, width: 40 * k, height: 14 * k, rx: 4 * k });
      }
      now.rows.forEach(function (r) {
        P.names.push(r.mac ? el('text', 'pic__name', svg, { x: G.col, y: G.floor + 16 * k })
          : el('text', 'pic__name', svg, { x: G.x - 10 * k, y: r.y + 4.5 * k, 'text-anchor': 'end' }));
        P.names[P.names.length - 1].textContent = r.label;
        for (var j = 0; j < r.n; j++) P.lamps.push(dot(tw, 9 * k, r.mac ? r.x + 3 * k + j * G.lamp : G.x + G.lamp * (j + 0.75), r.y));
      });
      P.vit = el('text', 'pic__name', svg, { x: G.x - 10 * k, y: G.floor - 12 * k, 'text-anchor': 'end' }); P.vit.textContent = 'the box';
      VITALS.forEach(function (v, j) {
        var x = G.x + G.lamp * (j + 0.75) - 4.5 * k, y = G.floor - 27 * k, h = 20 * k;
        el('rect', 'pic__well', tw, { x: x, y: y, width: 9 * k, height: h, rx: 1.5 * k });
        P.bars.push({ n: el('rect', 'pic__lvl ' + v[0], tw, { x: x, width: 9 * k, rx: 1.5 * k }), y: y + h, h: h });
      });

      now.list.forEach(function () { P.tokens.push(dot(svg, 4.4 * k, 0, 0)); });

      /* the monk, in the logo's own blocks */
      var m = P.monk = el('g', '', svg), b = el('g', '', m, { transform: 'scale(' + G.px + ')', 'shape-rendering': 'crispEdges' });
      el('path', 'logo__t', b, { d: 'M5 0h3v1h-3zM4 1h5v1h-5zM4 2h5v1h-5zM5 3h3v1h-3zM1 8h2v1h-2zM10 8h2v1h-2z' });
      el('path', 'pic__robe', b, { d: 'M3 4h7v1h-7zM2 5h9v1h-9zM2 6h2v1h-2zM5 6h3v1h-3zM9 6h2v1h-2zM2 7h2v1h-2zM5 7h3v1h-3zM9 7h2v1h-2zM5 8h3v1h-3zM1 9h11v1h-11zM0 10h13v1h-13z' });
      el('path', 'pic__seat', b, { d: 'M2 12h9v1h-9z' });
      plan(); draw();
    }
    function dot(parent, size, x, y) {
      var n = el('rect', '', parent, { x: -size / 2, y: -size / 2, width: size, height: size });
      n.__r = size / 2; n.__x = x; n.__y = y; place(n, x, y); return n;
    }
    /* up is a round light, trouble a square, down a hollow square, unknown a hollow ring: never color alone */
    function look(n, state, on) {
      put(n, 'class', 'pic__dot s-' + state); put(n, 'rx', (state === 'down' ? 1 : state === 'degraded' ? n.__r * 0.3 : n.__r).toString()); put(n, 'opacity', on.toFixed(2));
    }

    /* ---- one round, as times ---- */
    function plan() {
      var k = G.k, roof = [G.x + G.cw / 2 - 19.5 * k, G.top - 39 * k], at = DOWN, ys = [], ask = [], stop = [];
      var order = now.rows.filter(function (r) { return r.mac; }).concat([null], now.rows.filter(function (r) { return !r.mac; }).reverse());
      order.forEach(function (r) {
        var t0 = at, y = r ? r.y : G.floor - G.base / 2;
        if (r) for (var j = 0; j < r.n; j++) {
          ask[r.from + j] = at + 60; at += 85;
          if (now.list[r.from + j].state !== 'up') at += 700;               /* he waits a little for the one that says nothing */
        } else { G.vitAt = at + 60; at += 300; }
        at += 130;
        stop.push({ r: r, a: t0, b: at }); ys.push([(t0 + at) / 2, Math.min(y - 21 * k, G.floor - (r && r.mac ? 56 : 57) * k)]);
      });
      /* up through every shelf to the height of the roof, then onto it */
      var top = at + 420, home = top + 300, go = home + 40;
      ys.unshift([DOWN, ys[0][1]]);
      ys.push([top, roof[1]]);
      G.y = climb(ys); G.roof = roof; G.ask = ask; G.stop = stop; G.level = top; G.home = home; G.go = go; G.there = go + 850; G.sorted = G.there + 14 * now.list.length + 520;
      T = G.sorted + 250;
    }
    function monk(t) {
      /* off the edge before he sinks, and level with the roof before he steps back on it */
      var r = G.roof;
      if (t <= 0 || t >= G.home) return r;
      if (t < DOWN) return [mix(r[0], G.col, both(t / 380)), mix(r[1], G.y(DOWN), both((t - 260) / (DOWN - 260)))];
      return [mix(G.col, r[0], both((t - G.level + 60) / (G.home - G.level + 60))), G.y(t)];
    }
    /* his thought: the answers so far, six to a row, above his shoulder */
    function slot(i, m) { var k = G.k; return [m[0] + (40 + (i % 6) * 5.2) * k, m[1] + (1 - Math.floor(i / 6) * 5.2) * k]; }

    var him = [0, 0];
    function draw() {
      if (!svg) return;
      var end = t >= T, fixed = calm(), n = now.list.length, k = G.k;
      var m = monk(end ? T : t), i, a, o, s;
      place(P.monk, m[0], m[1]); him = m; if (api.each) api.each();
      put(svg, 'data-stale', stale ? '1' : '0');
      for (i = 0; i < n; i++) {
        s = now.list[i]; a = G.ask[i]; var L = P.lamps[i], K = P.tokens[i], D = P.page[i], old = was && was.key === now.key ? was.list[i].state : s.state;
        /* the lamp: dims when the round starts, comes back when it answers */
        if (stale) look(L, 'none', 1), place(L, L.__x, L.__y, 1);
        else if (end || t >= a + 140) { o = end ? 1 : (t - a - 140) / 420; look(L, s.state, 1); place(L, L.__x, L.__y, 1 + 0.45 * Math.sin(Math.PI * clamp(o)) * (1 - clamp(o))); }
        else { var off = out((t - (L.__y - G.top) * 1.6 / k) / 300); look(L, old, mix(1, 0.22, off)); place(L, L.__x, L.__y, t > a ? 1 - 0.25 * Math.sin(Math.PI * (t - a) / 140) : 1); }
        /* the answer: a small block that goes to him, out through the wall, and onto the page */
        var leave = a + 140, land = G.there + 14 * i + 520;
        if (fixed && !stale) { var q = slot(i, G.gate); look(K, s.state, 1); place(K, q[0] - 53 * k, q[1] + 9.4 * k, 1); }
        else if (stale || end || t < leave || t >= land) put(K, 'opacity', '0');
        else {
          var home = slot(i, t < G.go ? m : G.roof), p = both((t - leave) / 420), x = mix(L.__x, home[0], p), y = mix(L.__y, home[1], p) - 10 * k * Math.sin(Math.PI * p);
          if (t >= G.go) {
            var f = both((t - G.go) / 850), goal = G.small ? [G.gate[0] - 13 * k, G.pY + G.ph + 25 * k] : [G.pX - 38 * k, G.gate[1] + 10.4 * k];
            var off2 = [home[0] - slot(0, G.roof)[0], home[1] - slot(0, G.roof)[1]], u = both((t - G.there - 14 * i) / 520);
            var way = route(f, slot(0, G.roof), goal);
            x = mix(way[0] + off2[0], D.__x, u); y = mix(way[1] + off2[1], D.__y, u);
          }
          look(K, s.state, 1); place(K, x, y, 1);
        }
        var in_ = end || fixed || t >= land; look(D, stale ? 'none' : in_ ? s.state : old, 1);
        o = (t - land) / 420; place(D, D.__x, D.__y, end || !in_ || fixed ? 1 : 1 + 0.6 * Math.sin(Math.PI * clamp(o)) * (1 - clamp(o)));
      }
      /* the levels glide to the new reading */
      P.bars.forEach(function (b, j) {
        var to = now.vit[j], from = was ? was.vit[j] : to, v = to == null || stale ? 0 : mix(from == null ? 0 : from, to, end ? 1 : out((t - G.vitAt - 50 * j) / 420));
        var h = Math.max(v ? 1.5 * k : 0, b.h * v / 100); put(b.n, 'height', h.toFixed(2)); put(b.n, 'y', (b.y - h).toFixed(2));
      });
      var here = null; if (!end && !fixed) G.stop.forEach(function (x) { if (t >= x.a - 80 && t < x.b) here = x; });
      now.rows.forEach(function (r, j) { put(P.names[j], 'class', 'pic__name' + (here && here.r === r ? ' on' : '')); });
      put(P.vit, 'class', 'pic__name' + (here && !here.r ? ' on' : ''));
      var fresh = end || fixed || t >= G.there + 520, src = fresh ? now : was || now;
      look(P.head, stale ? 'none' : src.state === 'operational' ? 'up' : src.state === 'degraded' ? 'degraded' : 'down', 1);
      word(P.word, stale ? 'no contact' : G.small || G.pw > 215 * k ? src.word : src.state);

      var bad = now.list.filter(function (s) { return s.state !== 'up'; });
      word(say, stale ? 'No report has come from the lab, so nothing moves.'
        : end || fixed ? (bad.length ? n - bad.length + ' of ' + n + ' services answered. No answer from: ' + bad.map(function (s) { return s.label; }).join(', ') + '.' : 'All ' + n + ' services answered.')
        : t < G.stop[0].a - 80 ? 'replaying the last report'
        : here ? (here.r ? 'asking ' + here.r.label : 'reading the box')
        : t < G.go ? 'every answer is in' : 'sending the answers out');
    }
    /* from his shoulder through the opening in the wall */
    function route(f, a, b) {
      var g = [G.gate[0] - 13 * G.k, G.gate[1] + 10.4 * G.k], u = 1 - f;
      var c = [2 * g[0] - (a[0] + b[0]) / 2, 2 * g[1] - (a[1] + b[1]) / 2];
      return [u * u * a[0] + 2 * u * f * c[0] + f * f * b[0], u * u * a[1] + 2 * u * f * c[1] + f * f * b[1]];
    }

    /* ---- the clock ---- */
    function tick(at) {
      raf = 0; t += Math.max(0, Math.min(at - last, 50)); last = at;
      if (t >= T) { t = Infinity; run = false; }
      draw(); label();
      if (run) go(); else if (wait) { var w = wait; wait = null; api.set(w[0], w[1]); }
    }
    function go() { if (!raf && run && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function label() {
      var s = run ? 'pause' : t < T ? 'play' : 'replay';
      if (btn.textContent !== s) btn.textContent = s;
      btn.hidden = stale || calm();
    }
    function play() { if (t >= T) t = 0; run = true; label(); go(); }
    btn.addEventListener('click', function () {
      if (run) { run = false; held = true; halt(); draw(); label(); }
      else { held = false; play(); }
    });

    new ResizeObserver(function () {
      var w = box.clientWidth, f = parseFloat(getComputedStyle(box).fontSize);
      if (w && (Math.abs(w - W) > 0.5 || f !== F)) { W = w; F = f; build(); label(); }
    }).observe(box);
    new IntersectionObserver(function (e) {
      seen = e[e.length - 1].isIntersecting;
      if (!seen) return halt();
      if (first && now && !held && !stale && !calm()) { first = false; return play(); }
      go();
    }, { threshold: 0.35 }).observe(box);
    document.addEventListener('visibilitychange', function () { if (document.hidden) halt(); else go(); });

    var api = {
      /* for monk.js: where he is, in the picture's own pixels, and how many services answered */
      each: null,
      him: function () { return !svg || !now ? null : { x: him[0] + 6.5 * G.px, y: him[1], b: G.px, w: W, says: run ? 'on his round' : 'on the roof of the lab', doing: run ? 'round' : 'roof', n: stale ? 0 : now.list.filter(function (s) { return s.state === 'up'; }).length,
        /* where there are no words: right of the names, left of the page (on a phone, under it), above the floor */
        free: { from: G.x, to: G.small ? W - 4 : G.pX - 10, top: G.small ? 62 * G.k : 4, bottom: G.floor - (G.small ? 4 : 24 * G.k), shelf: G.top, col: G.col, floor: G.floor, k: G.k } }; },
      /* a new report: the page calls this each time it reads the feed */
      set: function (d, contact) {
        var next = read(d), isNew = !!now && next.at !== now.at, shape = !now || next.key !== now.key, off = contact === false;
        if (!isNew && !shape && off === stale) return;                   /* the same report again */
        if (run) { wait = [d, contact]; return; }
        if (!shape) next.rows.forEach(function (r, i) { r.x = now.rows[i].x; r.y = now.rows[i].y; });
        was = now; now = next; stale = off; t = Infinity;
        if (shape || !svg) build(); else { plan(); draw(); }
        if (seen && !held && !stale && !calm() && (isNew || first)) { first = false; play(); }
        label();
      },
      /* any moment of the round, for checks */
      at: function (ms) { run = false; halt(); t = ms; draw(); label(); return T; }
    };
    return api;
  };
})();
