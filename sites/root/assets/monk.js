/* monk.js: click the monk and he says something.
 *
 * He's drawn on a canvas (sky.js) or in the lab's picture, so a real button follows him around:
 * it can be clicked, tapped and reached with Tab, and a screen reader hears what he's doing. He
 * says hey once a visit, then only turns around now and then, so people know he's there. His words are in monk-lines.js, the newest piece comes from the writing
 * page itself, and the uptime run (run.js) is fetched only when somebody starts it.
 */
(function () {
  'use strict';
  var me = document.currentScript, L = window.MONK_LINES, root = document.documentElement;
  var os = window.matchMedia('(prefers-reduced-motion: reduce)');
  var calm = function () { return os.matches || root.getAttribute('data-motion') === 'reduced'; };
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var recall = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, remember = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };

  /* page: home, writing, projects, resume or lab. who: has him() and calls each() after every picture.
     host: what the button sits in. at(him): where he is in there */
  window.Monk = function (o) {
    var page = o.page, who = o.who, mid = document.getElementById('mid'), side = page === 'resume';
    var btn = make('button', 'him'), box = make('div', 'bubble'), live = make('p', 'bubble__p'), more = make('div', 'bubble__more'), tail = make('i', 'bubble__tail');
    btn.type = 'button'; box.hidden = true; live.setAttribute('role', 'status'); tail.setAttribute('aria-hidden', 'true');
    box.appendChild(live); box.appendChild(more); box.appendChild(tail);
    o.host.appendChild(btn); o.host.appendChild(box);
    /* his hey: for the eyes only, since the button already says so to a screen reader */
    var call = make('div', 'bubble bubble--call'), nib = make('i', 'bubble__tail'), words = make('span'); call.setAttribute('aria-hidden', 'true'); call.hidden = true; call.appendChild(words); call.appendChild(nib); o.host.appendChild(call);
    if (side) box.classList.add('bubble--side');

    /* ---- he's followed ---- */
    /* up: on the résumé, over his head, when the name is in the way beside him */
    var P = null, up = false, size = [0, 0], put = function (e, k, v) { v = Math.round(v) + 'px'; if (e.style[k] !== v) e.style[k] = v; };
    /* in the lab's picture he's among labels, so there a bubble goes beside him, or over or under him where
       only lamps are (P.free, from lab-picture.js). way() picks one as it opens, free() keeps it there */
    function way(e) {
      var f = P && P.free, h = who.him(); if (!f) return;
      var room = f.to - f.col - 13 * h.b - 14; e.way = room >= 210 ? 'side' : 'under'; if (e === box) e.style.maxWidth = 'min(36ch, ' + Math.floor(e.way === 'side' ? room : f.to - f.from) + 'px)';
    }
    function free(e, n, s, h) {
      var f = P.free, b = h.b, x, y;
      if (e.way === 'side') { x = P.x + 6.5 * b + 14; y = clamp(P.y + 6 * b - s[1] / 2, f.top, Math.max(f.top, f.bottom - s[1])); if (y + s[1] > f.shelf - 4) x = Math.max(x, f.col); x = Math.min(x, f.to - s[0]); }
      else {
        var low = P.y + 13 * b + 16, high = P.y - s[1] - 16, fits = { under: low + s[1] <= f.bottom, over: high >= f.top };
        if (!fits[e.way]) e.way = fits.under || (!fits.over && f.bottom - low > P.y - f.top) ? 'under' : 'over';
        y = e.way === 'under' ? Math.min(low, f.bottom - s[1]) : Math.max(high, f.top); x = clamp(P.x - s[0] / 2, f.from, Math.max(f.from, f.to - s[0]));
        put(n, 'left', clamp(P.x - x, 16, s[0] - 16) - 12);
      }
      e.setAttribute('data-way', e.way); put(e, 'left', x); put(e, 'top', y);
    }
    function follow() {
      var h = who.him(); if (!h) return;
      P = o.at(h); P.b = h.b; var w = Math.max(44, 13 * h.b + 10), t = Math.max(44, 13 * h.b + 8), says = 'The monk is ' + h.says + '. Say hi';
      put(btn, 'left', P.x - w / 2); put(btn, 'top', P.y + 13 * h.b / 2 - t / 2); put(btn, 'width', w); put(btn, 'height', t);
      if (btn.getAttribute('aria-label') !== says) btn.setAttribute('aria-label', says);
      if (P.free) { if (!call.hidden) free(call, nib, wide, h); if (!box.hidden) free(box, tail, size, h); return; }
      if (!call.hidden) { var l = clamp(P.x - wide[0] / 2, P.from, Math.max(P.from, P.to - wide[0])); put(call, 'left', l); put(call, 'top', P.y - wide[1] - 15 - 1.5 * h.b); put(nib, 'left', clamp(P.x - l, 16, wide[0] - 16) - 12); }
      if (box.hidden) return;
      if (side && up && P.words) { put(box, 'left', P.w - size[0]); put(box, 'top', Math.max(-5, P.y - size[1] - 4)); return; }
      if (side) { var level = P.y + 6 * h.b - size[1] / 2; put(box, 'top', P.end ? Math.min(level, P.end - size[1] - 4) : level); put(box, 'left', P.right ? P.x + 10 * h.b + 16 : P.x - 20 * h.b - 16 - size[0]); return; }
      var left = clamp(P.x - size[0] * 0.5, P.from, Math.max(P.from, P.to - size[0]));
      put(box, 'left', left); put(box, 'top', P.y - size[1] - 15); put(tail, 'left', clamp(P.x - left, 16, size[0] - 16) - 12);
    }

    /* ---- he speaks ---- */
    var timer = 0, over = false, done = null, said = -1e4;
    function hush(back) { clearTimeout(timer); if (box.hidden) return; var inside = box.contains(document.activeElement); box.hidden = true; if (inside && back !== false) btn.focus({ preventScroll: true }); var d = done; done = null; if (d) d(); }
    function wait(ms) { clearTimeout(timer); timer = setTimeout(function () { if (over || box.contains(document.activeElement)) return wait(1500); hush(); }, ms); }
    /* s: {text, link: [words, address], picks: [[words, what to do]], stay} */
    function say(s) {
      quiet(); done = null; box.hidden = false; live.textContent = ''; more.textContent = '';
      live.appendChild(document.createTextNode(s.text));
      if (s.link) { var a = make('a', '', s.link[0]); a.href = s.link[1]; live.appendChild(a); }
      (s.picks || []).forEach(function (p) { var b = make('button', 'bubble__pick', p[0]); b.type = 'button'; b.onclick = function (e) { e.stopPropagation(); p[1](); }; more.appendChild(b); });
      more.hidden = !more.firstChild;
      said = performance.now(); way(box); size = [box.offsetWidth, box.offsetHeight]; up = side && !!P && !!P.words && P.x - 20 * P.b - 16 - size[0] < P.words() + 10; follow();
      if (box.animate && !calm()) box.animate([{ opacity: 0, transform: side ? 'none' : 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(0.215,0.61,0.355,1)' });
      clearTimeout(timer); if (!s.stay) wait(Math.max(4200, 1600 + s.text.length * 75) + (s.picks || s.link ? 6000 : 0));
      done = s.done || null;
    }
    box.addEventListener('pointerenter', function () { over = true; }); box.addEventListener('pointerleave', function () { over = false; });
    /* Esc closes him first, and only then does what it does on the page */
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden && !running()) { e.stopPropagation(); e.preventDefault(); hush(); } }, true);
    document.addEventListener('pointerdown', function (e) { if (!box.hidden && !running() && !box.contains(e.target) && e.target !== btn) hush(false); });
    /* scrolling away closes him. The prompt scrolls the page too when it answers, and that doesn't count */
    if (mid && page !== 'resume') { var was = 0; mid.addEventListener('scroll', function () { follow(); if (performance.now() - said < 700) was = mid.scrollTop; if (!running() && Math.abs(mid.scrollTop - was) > 24) { hush(false); quiet(); } if (box.hidden && call.hidden) was = mid.scrollTop; }, { passive: true }); }

    /* ---- what he says ---- */
    var decks = {};
    /* every line once before any comes back */
    function draw(name, list) {
      if (!list || !list.length) return null;
      var d = decks[name]; if (!d || !d.length) { d = decks[name] = list.map(function (_, i) { return i; }); for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; } if (d.length > 1 && d[0] === decks[name + '!']) d.push(d.shift()); }
      decks[name + '!'] = d[0]; return list[d.shift()];
    }
    /* the newest piece: read from the writing page, by the dates in its own list. Two of one day take turns */
    var post = null;
    function pieces(doc) {
      var all = [].slice.call(doc.querySelectorAll('.rows .row')).map(function (r) { var w = (r.querySelector('.when') || {}).textContent || '', d = w.match(/\d{4}-\d\d(?:-\d\d)?/g); return { at: d ? d[d.length - 1] : '', url: r.getAttribute('href'), name: (r.querySelector('.t') || {}).textContent }; }).filter(function (p) { return p.at && p.url && p.name; });
      var top = all.reduce(function (m, p) { return p.at > m ? p.at : m; }, ''); return all.filter(function (p) { return p.at === top; });
    }
    function newest() {
      if (!post) post = page === 'writing' ? Promise.resolve(pieces(document)) :
        fetch('/writing/').then(function (r) { return r.ok ? r.text() : Promise.reject(0); }).then(function (t) { return pieces(new DOMParser().parseFromString(t, 'text/html')); }).catch(function () { post = null; return []; });
      return post;
    }
    var TURNS = {
      home: ['hello', 'doing', 'invite', 'ask', 'dog', 'sky', 'post', 'doing', 'any', 'ask', 'invite', 'sky', 'any'],
      writing: ['post', 'writing', 'dog', 'ask', 'writing', 'any'], projects: ['projects', 'post', 'dog', 'ask', 'any'], resume: ['resume', 'dog'], lab: ['lab', 'post', 'lab', 'dog', 'ask', 'any']
    }[page], KEY = 'monk97:monk:' + page, turn = +recall(KEY) || 0;
    function line(kind, h) {
      var t, s = L.sky;
      if (kind === 'doing') return (t = draw('doing ' + h.doing, L.doing[h.doing])) && { text: t };
      if (kind === 'sky') { var k = h.wind > 0.1 ? 'wind' : h.night > 0.5 && (h.weather === 'clear' || h.weather === 'some') ? 'night' : h.weather === 'some' ? 'day' : h.weather; return (t = draw('sky ' + k, s[k])) && { text: t }; }
      if (kind === 'ask') { t = draw('ask', L.ask); return { text: t[0], picks: t[1].map(function (a) { return [a[0], function () { say({ text: a[1] }); btn.focus({ preventScroll: true }); }]; }) }; }
      if (kind === 'invite') return window.Promise && me && me.getAttribute('data-src') ? { text: draw('invite', L.invite), picks: [['let\'s go', start], ['not now', function () { hush(); }]] } : null;
      if (kind === 'dog') { if (!window.__dog) return null; window.__dog.call(); return { text: draw('dog', (L.dog[page] || []).concat(L.dog.any)), picks: side ? [] : [[L.dog.pick, function () { hush(false); window.__letter('', btn); }]] }; }
      if (kind === 'projects') return L.projects[h.pick] ? { text: L.projects[h.pick] } : null;
      if (kind === 'lab') { t = draw('lab', L.lab); return t.indexOf('{n}') < 0 ? { text: t } : h.n ? { text: t.replace('{n}', h.n) } : null; }
      return (t = draw(kind, L[kind])) && { text: t };
    }
    /* tell(text, link): for the prompt, which prints it too */
    function talk(tell) {
      var h = who.him(), kind, s = null, n = 0; if (!h) return;
      if (page === 'home' && h.doing === 'sleep' && turn === 0) { s = line('doing', h); turn = 1; }
      while (!s && n++ < TURNS.length) {
        kind = TURNS[turn++ % TURNS.length];
        if (kind === 'post') {
          remember(KEY, turn);
          return newest().then(function (list) {
            var p = draw('pieces', list), t = draw('post', L.post); if (!p) return talk(tell);
            say({ text: t.replace('{post}', ''), link: [p.name, p.url] }); if (tell) tell(t.replace('{post}', ''), [p.name, p.url]);
          });
        }
        s = line(kind, h);
      }
      remember(KEY, turn); if (!s) s = { text: draw('any', L.any) };
      say(s); if (tell) tell(s.text);
    }
    var greet = function () { if (!running()) { met = true; keep('monk97:met', '1'); quiet(); talk(); } };
    btn.addEventListener('click', greet); call.addEventListener('click', greet);

    /* ---- so that people know he can be clicked ---- */
    var wide = [0, 0], off = 0, shouts = 0, met = false, keep = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
    try { met = !!localStorage.getItem('monk97:met'); } catch (e) {}
    function quiet() { clearTimeout(off); call.hidden = true; }
    function shout(text, ms) { words.textContent = text; call.hidden = false; way(call); wide = [call.offsetWidth, call.offsetHeight]; follow(); if (call.animate && !calm()) call.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(0.215,0.61,0.355,1)' }); clearTimeout(off); off = setTimeout(quiet, ms); }
    /* in sight: not under the page on a phone, not scrolled away, and nobody is busy typing or playing */
    function seen() {
      if (document.hidden || running() || loading || !box.hidden || document.querySelector('dialog[open], .console.is-open')) return false;
      var b = btn.getBoundingClientRect(), e = document.elementFromPoint && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !document.elementFromPoint || e === btn;
    }
    /* the first hey waits until he's in sight, so on a phone it comes when the page is scrolled to him */
    function hey() {
      if (!seen()) return setTimeout(hey, 1500);
      var h = who.him(), H = L.hey; if (!h) return setTimeout(hey, 800);
      if (who.wave) who.wave();
      if (!side && !recall(KEY + ':hey')) { remember(KEY + ':hey', '1'); shout(met ? H.again : H[h.doing] || H.first, 5200); }
      later();
    }
    /* then he turns around every so often: less for somebody he's met, and with a word only for who hasn't clicked yet */
    function later() {
      setTimeout(function () {
        if (seen()) { var can = who.wave && who.wave(); if (!met && !side && shouts < 3 && (shouts === 0 || can || !who.wave)) { shout(L.calls[shouts++ % L.calls.length], 3200); } }
        later();
      }, (met ? 38000 : 20000) + Math.random() * 14000);
    }
    setTimeout(hey, page === 'home' ? 3400 : 2200);

    /* ---- the uptime run: only at home, and only once it's asked for ---- */
    var game = null, loading = false;
    function running() { return !!(game && game.on); }
    function start(sure) {
      if (page !== 'home' || running() || loading) return;
      if (calm() && sure !== true) {
        if (who.him().small) mid.scrollTop = 0;
        say({ text: L.calm, stay: true, picks: [['yes', function () { start(true); }], ['no, thanks', function () { hush(); }]] });
        /* not at once: the Enter that typed "run" would press it */
        return setTimeout(function () { var b = more.firstChild; if (b && !box.hidden) b.focus({ preventScroll: true }); }, 250);
      }
      hush(false); quiet();
      var go = function () { loading = false; game = game || window.UptimeRun({ sky: who, say: say, hush: hush, lines: L, host: o.host, mid: mid, over: function (at) { btn.hidden = false; follow(); if (!at || !/^(INPUT|A)$/.test(at.tagName)) btn.focus({ preventScroll: true }); } }); btn.hidden = true; game.start(); };
      if (window.UptimeRun) return go();
      loading = true; var s = document.createElement('script'); s.src = me.getAttribute('data-src'); s.onload = go; s.onerror = function () { loading = false; say({ text: 'the pagers didn\'t load. i call that a good day.' }); }; document.head.appendChild(s);
    }

    who.each = follow; window.addEventListener('resize', function () { setTimeout(follow, 200); }, { passive: true }); follow();
    if (page === 'home' && location.hash === '#run') { remember(KEY + ':hey', '1'); try { history.replaceState(null, '', location.pathname); } catch (e) {} setTimeout(start, 1200); }
    window.__monk = { talk: talk, run: page === 'home' ? start : null };
    return window.__monk;
  };
})();
