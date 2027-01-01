/* reach.js: a short message from any page, straight to the inbox. site.js fetches it the first time somebody asks.
 *
 * While you write, a small letter in the corner fills up with your words, and an address puts a stamp on it. Send
 * folds it into a bird. The bird hovers until the far end (deploy/reach) has really answered: then it flies off, or it
 * comes back and unfolds, with every word still there. With reduced motion the same things happen without moving.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var os = window.matchMedia('(prefers-reduced-motion: reduce)');
  var calm = function () { return os.matches || root.getAttribute('data-motion') === 'reduced'; };
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var EASE = 'cubic-bezier(0.215,0.61,0.355,1)';
  var MOST = 500, LINKEDIN = 'https://www.linkedin.com/in/athreyas/', KEY = 'monk97:reach';
  /* the same shape the far end asks for */
  var MAIL = /^[^\s@<>"',;:()[\]\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i;
  /* slips that are easy to make and hard to see */
  var SLIPS = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com' };

  /* ---- the picture: 24 by 18 blocks ---- */
  var W = 24, H = 18, PW = 18, PH = 16, PX = 3, PY = 1, COLS = 14, ROWS = 5;
  /* p paper, e its edge, k a crease, b beak, i eye */
  var ENV = ['eeeeeeeeeeeeeeeeee', 'ekppppppppppppppke', 'epkppppppppppppkpe', 'eppkppppppppppkppe', 'epppkkppppppkkpppe', 'epppppkkppkkpppppe', 'epppppppkkpppppppe', 'eppppppppppppppppe', 'eppppppppppppppppe', 'eppppppppppppppppe', 'eeeeeeeeeeeeeeeeee'];
  var BIRD = [
    ['.....ee.........', '....eppe........', '....epppe.......', '.....epppe......', '.....eppppe.....', '......epppee....', 'ee....eppppeeee.', 'eppeeeepppppppipe', '.eppppppppppppppbb', '..eeppppppppppe..', '....eeeeeeeeee...'],
    ['................', '................', '................', '................', '..eeeeeee.......', '..epppppppee....', 'ee.eeppppppeeee.', 'eppeeeepppppppipe', '.eppppppppppppppbb', '..eeppppppppppe..', '....eeeeeeeeee...'],
    ['................', '................', '................', '................', '................', '...........eeee.', 'ee.......eeppppe.', 'eppeeeeeepppppipe', '.epppppppppppppbb', '..eeepppppppppe..', '....epppppeeee...', '...epppppe.......', '...eppppe........', '...eppee.........', '....ee...........']
  ];
  var FLAP = [0, 1, 2, 1];

  /* every word as [line, where it starts, how long], in blocks: a page that looks like yours, too small to read */
  var ink = function (text) {
    var out = [], row = 0, col = 0;
    text.split('\n').forEach(function (line, n) {
      if (n) { row++; col = 0; }
      (line.match(/\S+/g) || []).forEach(function (w) {
        var long = clamp(Math.round(w.length / 2.6), 1, 7);
        if (col && col + long > COLS) { row++; col = 0; }
        out.push([row, col, long]); col += long + 1;
      });
    });
    return out;
  };

  /* s: {words, inked, line, stamp, cursor, stage} */
  var paint = function (c, b, s, C) {
    var box = function (x, y, w, h, color) { c.fillStyle = color; c.fillRect(Math.round(x * b), Math.round(y * b), Math.round((x + w) * b) - Math.round(x * b), Math.round((y + h) * b) - Math.round(y * b)); };
    var sprite = function (rows, x, y) { rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (C[r[i]]) box(x + i, y + j, 1, 1, C[r[i]]); }); };
    var stamp = function (x, y) { box(x, y, 3, 4, C.s); box(x + 1, y + 1, 1, 1, C.p); };
    c.clearRect(0, 0, W * b, H * b);
    if (s.bird != null) return sprite(BIRD[s.bird], PX, 2 + (s.bob || 0));
    if (s.stage >= 3) { sprite(ENV, PX, 4); if (s.stamp) stamp(PX + 13, 6); return; }
    /* the sheet, folded in thirds from the bottom */
    var h = [PH, 11, 6][s.stage || 0], y = PY + (s.stage ? [0, 2, 5][s.stage] : 0);
    box(PX, y, PW, h, C.e); box(PX + 1, y + 1, PW - 2, h - 2, C.p);
    if (s.stage) { box(PX + 1, y + h - 5 + (s.stage === 2 ? 1 : 0), PW - 2, 1, C.k); return; }
    c.clearRect(Math.round(PX * b), Math.round(PY * b), b, b); c.clearRect(Math.round((PX + PW - 1) * b), Math.round(PY * b), b, b);
    c.save(); c.beginPath(); c.rect((PX + 1) * b, (PY + 2) * b, (PW - 2) * b, (PH - 4) * b); c.clip();
    var left = s.inked, end = [0, 0], up = s.line || 0;
    s.words.some(function (w) {
      if (left <= 0) return true;
      var long = Math.min(w[2], left); left -= w[2]; end = [w[0], w[1] + long];
      box(PX + 2 + w[1], PY + 3 + (w[0] - up) * 2.5, long, 1, C.n);
    });
    if (s.cursor) box(PX + 2 + Math.min(end[1] + (s.words.length ? 0.4 : 0), COLS), PY + 2.5 + (end[0] - up) * 2.5, 0.8, 2, C.n);
    c.restore();
    if (s.stamp) stamp(PX + PW - 2, PY - 1 + (1 - s.stamp) * -2);
  };

  /* ---- the far end ---- */
  var ask = function (method, body) {
    var stop = window.AbortController ? new AbortController() : null, timer = stop && setTimeout(function () { stop.abort(); }, 15000);
    /* fetch in its own mode, so the browser says which site this is even on the lab page, which sends no referrer */
    return fetch('/api/reach', { method: method, cache: 'no-store', signal: stop ? stop.signal : undefined, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { clearTimeout(timer); return { ok: r.ok, status: r.status, error: d.error, ticket: d.ticket }; }); },
        function (e) { clearTimeout(timer); return { ok: false, status: 0, error: e && e.name === 'AbortError' ? 'silence' : 'offline' }; });
  };
  var after = function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };

  window.Reach = function () {
    var box = make('dialog', 'reach'); box.id = 'reach'; box.setAttribute('aria-labelledby', 'reach-h');
    var cap = make('span', 'cap', 'message'); cap.id = 'reach-h';
    var shut = make('button', 'x', 'close ×'); shut.type = 'button';
    var form = make('form', 'reach__form'); form.noValidate = true;
    var top = make('div', 'reach__top'), who = make('div', 'reach__who');
    var to = make('p', 'reach__row'); to.appendChild(make('span', 'sub', 'to')); to.appendChild(make('span', '', 'athreyas'));
    var row = make('label', 'reach__row'); row.appendChild(make('span', 'sub', 'from'));
    var from = make('input', 'reach__in'); from.type = 'email'; from.id = 'reach-from'; from.name = 'email'; from.autocomplete = 'email'; from.placeholder = 'you@example.com'; from.maxLength = 120; from.spellcheck = false;
    from.setAttribute('aria-label', 'Your email address'); from.setAttribute('aria-describedby', 'reach-hint'); from.setAttribute('autocapitalize', 'off'); row.appendChild(from);
    var hint = make('p', 'reach__hint'); hint.id = 'reach-hint'; hint.setAttribute('role', 'status');
    who.appendChild(to); who.appendChild(row); who.appendChild(hint);
    var art = make('canvas', 'reach__art'); art.setAttribute('aria-hidden', 'true'); top.appendChild(who); top.appendChild(art);
    var words = make('textarea', 'reach__words'); words.id = 'reach-words'; words.name = 'message'; words.rows = 4; words.placeholder = 'say hi, ask something, tell me what broke…'; words.setAttribute('aria-label', 'Your message');
    /* people never see this one, and programs that fill in every field do */
    var trap = make('input', 'reach__trap'); trap.type = 'text'; trap.name = 'website'; trap.tabIndex = -1; trap.autocomplete = 'off'; trap.setAttribute('aria-hidden', 'true');
    var end = make('div', 'reach__end'), say = make('p', 'reach__say'), count = make('span', 'reach__count'), go = make('button', 'reach__go', 'send');
    say.setAttribute('role', 'status'); go.type = 'submit'; end.appendChild(say); end.appendChild(count); end.appendChild(go);
    [top, words, trap, end].forEach(function (e) { form.appendChild(e); });
    var done = make('div', 'reach__done'), thanks = make('p', 'reach__thanks'), back = make('p', 'sub'), more = make('div', 'reach__more'), again = make('button', 'reach__again', 'write another'), bye = make('button', 'reach__go', 'close');
    thanks.tabIndex = -1; again.type = bye.type = 'button'; more.appendChild(again); more.appendChild(bye); done.appendChild(thanks); done.appendChild(back); done.appendChild(more); done.hidden = true;
    var bird = make('canvas', 'reach__bird'); bird.setAttribute('aria-hidden', 'true'); bird.hidden = true;
    [cap, shut, form, done, bird].forEach(function (e) { box.appendChild(e); });
    document.body.appendChild(box);

    /* ---- the letter is drawn only while something on it changes ---- */
    var s = { words: [], inked: 0, line: 0, stamp: 0, cursor: true, stage: 0, bird: null }, busy = false, raf = 0, last = 0, colors = null, size = [0, 0];
    var palette = function () {
      var v = getComputedStyle(box), g = function (n, or) { return v.getPropertyValue(n).trim() || or; };
      colors = { p: g('--paper', '#fff'), e: g('--paper-edge', '#889'), k: g('--paper-fold', '#bbc'), n: g('--ink', '#4a57c9'), s: g('--stamp', '#ab4205'), b: g('--peach', '#fab387'), i: g('--ink', '#4a57c9') };
    };
    /* block: in CSS pixels */
    var fit = function (canvas, block) { var d = Math.min(3, window.devicePixelRatio || 1), b = Math.max(1, Math.round(block * d)); if (canvas.width !== W * b || canvas.height !== H * b) { canvas.width = W * b; canvas.height = H * b; } return b; };
    var block = function () { return art.clientWidth ? art.clientWidth / W : 5; };
    var draw = function () { var c = art.getContext && art.getContext('2d'); if (!c) return; if (!colors) palette(); paint(c, fit(art, block()), s, colors); };
    var total = function () { return s.words.reduce(function (n, w) { return n + w[2]; }, 0); };
    var goal = function () { var l = s.words[s.words.length - 1]; return { inked: total(), line: l ? Math.max(0, l[0] - ROWS + 1) : 0, stamp: MAIL.test(from.value.trim()) ? 1 : 0 }; };
    var settle = function () { var g = goal(); s.inked = g.inked; s.line = g.line; s.stamp = g.stamp; draw(); };
    var step = function (t) {
      raf = 0; var dt = Math.min(50, t - last), g = goal(), k = 1 - Math.exp(-dt / 55), still = true; last = t;
      ['inked', 'line', 'stamp'].forEach(function (n) { var d = g[n] - s[n]; if (Math.abs(d) < 0.03) s[n] = g[n]; else { s[n] += d * k; still = false; } });
      draw(); if (!still && box.open && !busy) raf = requestAnimationFrame(step);
    };
    var touch = function () { s.words = ink(words.value); s.cursor = true; if (busy) return; if (calm()) return settle(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    /* the cursor on the letter blinks like the others on the site, while you're in the box */
    setInterval(function () { if (!box.open || busy || raf || form.hidden || document.hidden) return; var on = calm() || document.activeElement !== words || !s.cursor; if (on !== s.cursor) { s.cursor = on; draw(); } }, 550);

    /* plays stages one after the other */
    var play = function (list, ms) { return list.reduce(function (p, f) { return p.then(function () { f(); draw(); return after(ms); }); }, Promise.resolve()); };
    var stage = function (n) { return function () { s.stage = n; s.bird = null; }; }, wing = function (n) { return function () { s.bird = n; s.bob = 0; }; };
    var hover = 0;
    var fold = function () {
      cancelAnimationFrame(raf); raf = 0; settle(); s.cursor = false;
      if (calm()) { s.stage = 3; draw(); return Promise.resolve(); }
      return play([stage(0), stage(1), stage(2), stage(3), stage(3), stage(3), wing(1), wing(0)], 85).then(function () {
        var n = 0; hover = setInterval(function () { n++; s.bird = FLAP[n % 4]; s.bob = [0, 1, 0, 0][n % 4]; draw(); }, 130);
      });
    };
    var unfold = function () {
      clearInterval(hover); if (calm()) { s.stage = 0; s.bird = null; s.cursor = true; draw(); return Promise.resolve(); }
      return play([wing(1), stage(3), stage(3), stage(2), stage(1), stage(0)], 85).then(function () { s.cursor = true; draw(); });
    };
    /* out of the panel, a little dip, then up and away past the top right corner */
    var fly = function () {
      clearInterval(hover); if (calm()) return Promise.resolve();
      var r = art.getBoundingClientRect(), b0 = block(), c = bird.getContext && bird.getContext('2d'); if (!c || !r.width) return Promise.resolve();
      var w = window.innerWidth, h = window.innerHeight, p = [[r.left, r.top], [r.left - Math.min(170, r.left * 0.6), r.top + 90], [r.left - Math.min(60, r.left * 0.2), r.top - h * 0.28], [w + 30, -120]];
      var at = function (t, k) { var u = 1 - t; return u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]; };
      s.stage = 9; art.getContext('2d').clearRect(0, 0, art.width, art.height);
      var b = fit(bird, b0); bird.style.width = W * b0 + 'px'; bird.style.height = H * b0 + 'px'; bird.hidden = false;
      return new Promise(function (finish) {
        var t0 = performance.now(), ms = 1500, over = false;
        var stop = function () { if (over) return; over = true; bird.hidden = true; finish(); };
        setTimeout(stop, ms + 400);   /* a hidden tab draws no frames */
        var f = function (now) {
          if (over) return; var q = clamp((now - t0) / ms, 0, 1), t = q * q * (3 - 2 * q) * 0.55 + q * q * 0.45, back = at(Math.min(1, t + 0.01), 0) < at(t, 0);
          paint(c, b, { bird: q > 0.72 ? 1 : FLAP[Math.floor((now - t0) / 75) % 4] }, colors);
          var k = 1 - 0.45 * t; bird.style.transform = 'translate(' + at(t, 0).toFixed(1) + 'px,' + at(t, 1).toFixed(1) + 'px) scale(' + (back ? -k : k).toFixed(3) + ',' + k.toFixed(3) + ')';
          if (q >= 1) return stop(); requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
    };

    /* ---- the fields ---- */
    var HINT = 'your email, so I can write back', sure = false, slip = null;
    var tell = function (text, kind) { hint.textContent = text; hint.className = 'reach__hint' + (kind ? ' is-' + kind : ''); };
    var long = function () { return Array.from(words.value.trim()).length; };
    var grow = function () {
      var was = words.offsetHeight; words.style.height = 'auto'; var h = words.scrollHeight; if (!h) return;
      words.style.height = was + 'px'; void words.offsetHeight; words.style.height = h + 2 + 'px';   /* the stylesheet sets the least, the most, and how fast */
    };
    var left = function () { var n = MOST - long(); count.textContent = n < 100 ? (n < 0 ? -n + ' too many' : n + ' left') : ''; count.className = 'reach__count' + (n < 0 ? ' is-bad' : ''); };
    var keep = function () { try { if (words.value || from.value) sessionStorage.setItem(KEY, JSON.stringify([from.value, words.value])); else sessionStorage.removeItem(KEY); } catch (e) {} };
    var shake = function (e) { if (calm()) return; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };
    var address = function () {
      slip = null; var v = from.value.trim(), d = v.slice(v.lastIndexOf('@') + 1).toLowerCase();
      from.removeAttribute('aria-invalid');
      if (MAIL.test(v) && SLIPS.hasOwnProperty(d)) {
        slip = v.slice(0, v.lastIndexOf('@') + 1) + SLIPS[d]; tell('did you mean ', 'ask');
        var b = make('button', 'reach__fix', slip); b.type = 'button'; b.onclick = function () { from.value = slip; address(); touch(); keep(); words.focus(); }; hint.appendChild(b); hint.appendChild(document.createTextNode('?')); return;
      }
      tell(HINT);
    };
    from.addEventListener('input', function () { sure = false; address(); touch(); keep(); });
    words.addEventListener('input', function () { say.textContent = ''; touch(); grow(); left(); keep(); });
    from.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing && !(e.metaKey || e.ctrlKey)) { e.preventDefault(); words.focus(); } });
    /* the page's own keys (1 to 5, h, /) rest while this is open */
    box.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing && !form.hidden) { e.preventDefault(); send(); } });
    form.addEventListener('submit', function (e) { e.preventDefault(); send(); });

    /* ---- sending ---- */
    var ticket = null, since = 0;
    /* a ticket says when the page started writing. The far end wants one, a few seconds old, and takes it once */
    var fetchTicket = function () { return ask('GET').then(function (r) { ticket = r.ok && r.ticket ? r.ticket : null; since = Date.now(); return r; }); };
    var post = function () { return ask('POST', { message: words.value.trim(), reply: from.value.trim(), page: location.pathname, ticket: ticket, website: trap.value }); };
    var deliver = function (again) {
      var ready = ticket ? Promise.resolve({ ok: true }) : fetchTicket();
      return ready.then(function (r) { return ticket ? after(Math.max(0, 3200 - (Date.now() - since))).then(post) : r.ok ? { ok: false, status: 502 } : r; }).then(function (r) {
        if (r.error === 'used') return { ok: true };                                             /* the answer got lost the first time: it did arrive */
        if (r.error === 'ticket' && !again) { ticket = null; return deliver(true); }              /* open since yesterday */
        return r;
      });
    };
    var lost = function (r) {
      var l = 'Your words are still here.', t = {
        'visitor limit': 'that\'s five from you today, which is as many as I take. Tomorrow works, or ', 'day limit': 'the mailbag is full for today. Tomorrow works, or ',
        offline: 'no connection, so nothing was sent. ' + l + ' Try again, or ', silence: 'no answer came back, so I can\'t tell if it arrived. Send it again and it won\'t come twice, or '
      }[r.error] || 'that didn\'t go out, and it\'s my end that broke. ' + l + ' Try again, or ';
      say.textContent = t; var a = make('a', '', 'find me on LinkedIn'); a.href = LINKEDIN; a.target = '_blank'; a.rel = 'noopener noreferrer'; say.appendChild(a); say.appendChild(document.createTextNode('.'));
    };
    var lock = function (on) { busy = on; words.readOnly = from.readOnly = on; go.setAttribute('aria-disabled', on); go.classList.toggle('is-busy', on); };
    var send = function () {
      if (busy) return; var v = from.value.trim(), n = long(); say.textContent = '';
      if (!n) { say.textContent = 'there\'s nothing on the letter yet.'; shake(words); return words.focus(); }
      if (n > MOST) { say.textContent = 'a little shorter, please: ' + MOST + ' characters is the most.'; shake(words); return words.focus(); }
      if (v && !MAIL.test(v)) { tell('that address doesn\'t look finished', 'bad'); from.setAttribute('aria-invalid', 'true'); shake(row); return from.focus(); }
      if (!v && !sure) { sure = true; tell('without it I can\'t write back. send again if that\'s fine', 'ask'); return from.focus(); }
      lock(true); go.textContent = 'sending'; var folded = fold();
      return Promise.all([deliver(), folded.then(function () { return after(calm() ? 0 : 420); })]).then(function (all) {
        var r = all[0];
        if (r.ok) return sent(v);
        return unfold().then(function () {
          lock(false); go.textContent = 'send';
          if (r.error === 'domain') { tell('nothing at ' + v.slice(v.lastIndexOf('@') + 1) + ' takes mail. check the spelling?', 'bad'); from.setAttribute('aria-invalid', 'true'); shake(row); return from.focus(); }
          lost(r); shake(form); go.focus();
        });
      });
    };
    var sent = function (v) {
      go.textContent = '✓'; go.classList.add('is-done'); try { sessionStorage.removeItem(KEY); } catch (e) {}
      if (window.__prompt && window.__prompt.say) window.__prompt.say('sent. thank you.');
      return fly().then(function () {
        var h = box.offsetHeight; form.hidden = true; done.hidden = false; thanks.textContent = 'sent. thank you.'; back.textContent = v ? 'when I write back, it goes to ' + v + '.' : 'you left no address, so I can\'t write back.';
        if (!calm() && box.animate && h) { box.animate([{ height: h + 'px' }, { height: box.offsetHeight + 'px' }], { duration: 300, easing: EASE }); done.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE }); }
        thanks.focus({ preventScroll: true }); fresh();
      });
    };
    var fresh = function () { lock(false); from.value = words.value = trap.value = ''; words.style.height = ''; go.textContent = 'send'; go.classList.remove('is-done'); say.textContent = ''; sure = false; ticket = null; s.stage = 0; s.bird = null; s.cursor = true; s.words = []; tell(HINT); left(); settle(); };

    var show = function () { form.hidden = false; done.hidden = true; if (!ticket) fetchTicket(); };
    again.onclick = function () { show(); palette(); settle(); words.focus(); };
    /* a letter that's on its way is seen off first: a few seconds at most, and then you know */
    var close = function () { if (!busy) box.close(); };
    box.addEventListener('cancel', function (e) { if (busy) e.preventDefault(); });
    shut.onclick = bye.onclick = close;
    box.addEventListener('click', function (e) { if (e.target === box && !busy) { var r = box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    /* the theme may change while it's open */
    new MutationObserver(function () { setTimeout(function () { palette(); if (box.open && !busy) draw(); }, 30); }).observe(root, { attributes: true });
    window.addEventListener('resize', function () { if (box.open && !busy) draw(); }, { passive: true });

    tell(HINT);
    try { var old = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (old) { from.value = String(old[0] || ''); words.value = String(old[1] || ''); address(); } } catch (e) {}

    /* text: what was typed after `reach`. button: what was pressed, and the card grows out of it */
    var open = function (text, button) {
      if (box.open) return; if (!box.showModal) { location.href = LINKEDIN; return; }
      if (!busy) show(); if (text) words.value = text;
      box.showModal(); palette(); s.words = ink(words.value); if (!busy) { s.inked = 0; grow(); left(); if (calm()) settle(); else { draw(); touch(); } }
      var b = box.getBoundingClientRect(), a = button && button.getBoundingClientRect ? button.getBoundingClientRect() : null;
      if (!calm() && box.animate && b.width) box.animate([a && a.width ? { transform: 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')', opacity: 0.3 } : { transform: 'translateY(14px) scale(.985)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EASE });
      (text && !from.value ? from : words).focus({ preventScroll: true }); words.setSelectionRange(words.value.length, words.value.length);
    };
    return { open: open, _: { paint: paint, ink: ink, state: s, send: function () { return send(); } } };
  };
})();
