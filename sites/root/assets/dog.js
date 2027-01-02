/* dog.js: he has a letter in his mouth. Click him and it opens (reach.js); send it and he carries it off.
 *
 * The same dog on every page: on the hill beside the monk, in the bottom right corner of the lab, by the contact lines of the résumé,
 * under the list of parts beside an article. He's a real button with a drawing in it, so a click, a tap, Tab and a
 * screen reader all find him. Now and then he wags. With reduced motion he only sits.
 */
(function () {
  'use strict';
  var root = document.documentElement, page = document.body.dataset.page, kind = document.body.dataset.kind;
  var os = window.matchMedia('(prefers-reduced-motion: reduce)'), small = window.matchMedia('(max-width: 899px)');
  var calm = function () { return os.matches || root.getAttribute('data-motion') === 'reduced'; };
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  /* sixteen blocks wide, fifteen high, looking left. o coat, D ear, w white, k eye, n nose, c collar; his letter is laid over */
  var W = 16, H = 15, COAT = { o: '#d9a066', D: '#8f563b', w: '#f6ead8', k: '#222034', n: '#3d2230', c: '#2aa198' };
  var HEAD = ['.....oooo.......', '....oooooo......', '....ookooDD.....', '...oooooDDD.....', '...nnoooDDD.....', '...owwwooDD.....', '.....ccccoo.....'];
  var SHUT = HEAD.slice(); SHUT[2] = '....ooDooDD.....';
  var SIT = ['.....wwooooo....', '.....wwoooooo...', '.....owooooooo..', '.....oo.oooooo..', '.....oo.oooooo..', '....ooo.oooooo..'];
  var TAIL = [[[14, 13], [15, 13]], [[14, 12], [15, 11], [15, 12]], [[14, 11], [14, 12], [15, 10]]];
  var RUN = [
    [3, ['.....wwoooooo...', '.....owoooooooo.', '.....oooooooooo.', '...ooo......ooo.', '..oo..........oo'], [[13, 9], [14, 8], [15, 7], [15, 6]]],
    [2, ['.....wwoooooo...', '.....owoooooooo.', '.....oooooooooo.', '......ooo.oooo..', '.......oo.oo....'], [[13, 9], [14, 8], [14, 7]]]
  ];
  /* slower than a run: a trot, one pair of legs and then the other */
  var WALK = [
    [3, RUN[0][1].slice(0, 3).concat(['.....oo.....oo..', '....oo.......oo.']), [[13, 9], [14, 8], [15, 7]]],
    [3, RUN[0][1].slice(0, 3).concat(['......oo...oo...', '......oo...oo...']), [[13, 9], [14, 8], [14, 7]]]
  ];
  var LETTER = ['lllll', 'lLLSl', 'lLLLl', 'lllll'];
  var PAPER = { l: '#9aa0bb', L: '#ffffff', S: '#c2541b' };

  /* b: pixels to a block. s: {tail, shut, run, slow, head, letter}. At x, y in blocks */
  var paint = function (c, b, s, x, y) {
    var box = function (i, j, color) { var l = Math.round((x + i) * b), t = Math.round((y + j) * b); c.fillStyle = color; c.fillRect(l, t, Math.round((x + i + 1) * b) - l, Math.round((y + j + 1) * b) - t); };
    var rows = function (list, top, left, colors) { list.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (colors[r[i]]) box(left + i, top + j, colors[r[i]]); }); };
    /* in a car there's only his head, and the letter hanging over the door */
    if (s.head) { rows(s.shut ? SHUT : HEAD, 2, 0, COAT); if (s.letter) rows(LETTER, 6.5, 0, PAPER); return; }
    var run = s.run == null ? null : (s.slow ? WALK : RUN)[s.run % 2], top = run ? run[0] : 2;
    (run ? run[2] : TAIL[s.tail || 0]).forEach(function (t) { box(t[0], t[1] + (run ? top - 2 : 0), COAT.o); });
    rows(run ? run[1] : SIT, top + 7, 0, COAT); rows(s.shut ? SHUT : HEAD, top, 0, COAT);
    if (s.letter) rows(LETTER, top + 4.5, 0, PAPER);
  };

  var btn = make('button', 'dog'), art = make('canvas', 'dog__art'), tag = make('span', 'dog__tag', 'message me');
  btn.type = 'button'; btn.setAttribute('aria-label', 'Message me. The dog takes your letter'); btn.setAttribute('aria-haspopup', 'dialog'); art.setAttribute('aria-hidden', 'true'); tag.setAttribute('aria-hidden', 'true');
  btn.appendChild(art); btn.appendChild(tag);
  var s = { tail: 0, shut: false, letter: true }, block = 3, over = false, timer = 0, off = 0;
  var draw = function () {
    var c = art.getContext && art.getContext('2d'), b = Math.max(1, Math.round(block * Math.min(3, window.devicePixelRatio || 1))); if (!c) return;
    if (art.width !== W * b) { art.width = W * b; art.height = H * b; } art.style.width = W * block + 'px'; art.style.height = H * block + 'px';
    c.clearRect(0, 0, art.width, art.height); paint(c, b, s, 0, 0);
  };
  /* wags n times and is still again */
  var wag = function (n) {
    clearTimeout(timer); var k = 0, go = function () { s.tail = [1, 2, 1, 0][k % 4]; draw(); if (++k < n * 4 || over && !calm()) timer = setTimeout(go, 95); else rest(); };
    if (calm()) return; go();
  };
  var rest = function () {
    clearTimeout(timer); s.tail = 0; s.shut = false; draw();
    timer = setTimeout(function () { if (calm() || document.hidden) return rest(); if (Math.random() < 0.5) { s.shut = true; draw(); timer = setTimeout(rest, 150); } else wag(2); }, 3500 + Math.random() * 4500);
  };
  var show = function (ms) { btn.classList.add('is-told'); clearTimeout(off); off = setTimeout(function () { btn.classList.remove('is-told'); }, ms); };
  btn.addEventListener('pointerenter', function () { over = true; wag(1); }); btn.addEventListener('pointerleave', function () { over = false; });
  btn.addEventListener('click', function (e) { e.stopPropagation(); btn.classList.remove('is-told'); if (window.__letter) window.__letter('', art); });

  /* o.host: what he sits in. o.who: calls each() after every picture. o.at(): x, where he'd like to be, between from and to;
   * floor(x), the ground there; b, how big a block is; moves, while the monk is out and about; or ride, a seat in a car.
   * o.words: what he may never sit on. Where it reaches down to him he goes behind it.
   * He goes there on his own legs, looking the way he goes, and sits down when there's nowhere to go. Point at him and he waits for you */
  var put = function (o) {
    btn.classList.toggle('dog--free', !!o.at); o.host.appendChild(btn); draw();
    if (!o.at) return rest();
    var x = null, key = '', last = 0, go = false, dir = -1, far = 0, legs = 0, pace = 0, was = '', look = '', seen = -1e3;
    var place = function () {
      var p = o.at(), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), long = now - last > 800, r, b, l, t; if (!p) return; last = now; r = p.ride;
      if (r) {
        b = Math.max(2, Math.round(r.b)); go = false; x = r.x; far = x; dir = r.right ? 1 : -1; l = r.x - 8 * b; t = r.y - 9 * b;
      } else {
        b = p.b; var to = Math.max(p.from, Math.min(p.to, p.x)), edge = to !== p.x, d;
        if (x === null || long || p.still || calm() || key !== p.key) { x = far = to; go = false; }
        d = to - x; if (!p.still && !calm()) go = !over && (p.moves && !edge || Math.abs(d) > (go ? 0.5 : 2 * b));
        if (go) {
          var step = Math.min(Math.abs(d), Math.max(170, pace * 1.8) * dt); x += d < 0 ? -step : step; if (dt) pace += (step / dt - pace) * 0.15;
          /* he only turns around once he has really gone the other way */
          if ((x - far) * dir > 0) far = x; else if ((far - x) * dir > 1.5) { dir = -dir; far = x; }
          s.slow = pace < (s.slow ? 50 : 38); legs += dt * (s.slow ? Math.max(3.2, Math.min(6, pace / 6)) : 9);
        } else { dir = -1; far = x; pace = 0; }
        l = x - 8 * b; t = p.floor(x) - H * b;
      }
      key = p.key || key; s.head = !!r; s.run = go ? Math.floor(legs) % 2 : null;
      var is = [b, s.run, s.slow, s.head].join(); if (is !== look) { look = is; block = b; draw(); }
      btn.classList.toggle('is-right', dir > 0); btn.classList.toggle('is-riding', !!r);
      l = Math.round(l); t = Math.round(t); is = l + ' ' + t; if (is !== was) { was = is; btn.style.left = l + 'px'; btn.style.top = t + 'px'; }
      if (o.words && now - seen > 300) {
        seen = now; var me = btn.getBoundingClientRect();
        btn.classList.toggle('is-behind', [].some.call(document.querySelectorAll(o.words), function (e) { var q = e.getBoundingClientRect(); return q.height && q.bottom > me.top && q.top < me.bottom && q.right > me.left && q.left < me.right; }));
      }
    };
    var first = o.who.each; o.who.each = function () { if (first) first(); place(); }; window.addEventListener('resize', function () { setTimeout(place, 220); }, { passive: true }); place(); rest();
    /* once a visit he says what he's for, after the monk has said hey */
    try { if (sessionStorage.getItem('monk97:dog')) return; } catch (e) {}
    setTimeout(function tell() {
      var r = btn.getBoundingClientRect(), e = document.elementFromPoint && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (document.hidden || document.querySelector('dialog[open]') || e && !btn.contains(e)) return setTimeout(tell, 2500);
      try { sessionStorage.setItem('monk97:dog', '1'); } catch (x) {} show(5000); wag(3);
    }, 9000);
  };

  window.__dog = {
    put: put, paint: paint, W: W, H: H,
    /* reach.js has the letter while it's open, and while he's out delivering it */
    letter: function (has) { if (s.letter === has) return; s.letter = has; draw(); if (has) wag(2); },
    /* the monk talks about him */
    call: function () { show(6000); wag(4); if (!calm() && btn.animate) btn.animate([{ transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); }
  };

  /* pages without a hill: in the lab on the line over monk97.me, beside the article, and on a phone at its end, so that he never sits on the words */
  if (page === 'resume') put({ host: document.querySelector('.contact') || document.querySelector('.page') });
  else if (page === 'lab') { var floor = make('div', 'dog-floor'); (document.querySelector('.side') || document.querySelector('.page')).appendChild(floor); put({ host: floor }); }
  else if (kind === 'piece' || page === '404') {
    var seat = function () { put({ host: !small.matches && document.querySelector('.stay') || document.querySelector('.page') }); };
    seat(); if (small.addEventListener) small.addEventListener('change', seat);
  }
  window.addEventListener('resize', draw, { passive: true });
})();
