/* status.js — renders the lab health page from a sanitized feed.
   The feed carries labels, states and percentages. Nothing addressable.

   Four presentations of the same data; the choice is the visitor's and
   persists per browser. Default is `rows`. */
(function () {
  'use strict';

  var FEED     = '/api/status';   /* _worker.js: the collector's latest push */
  var FALLBACK = '/assets/status.json';   /* the sample: local preview has no Worker */
  var REFRESH = 45000;            /* page -> worker */
  var DELAYED = 10 * 60 * 1000;   /* collector pushes at least every 5m */
  var STALE   = 60 * 60 * 1000;
  var VIEW_KEY = 'monk97:labview';
  var VIEWS = ['rows', 'terminal', 'table', 'cards'];

  var $ = function (s) { return document.querySelector(s); };
  var el = function (t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  };

  var STATE_TEXT = {
    operational: 'ALL SYSTEMS OPERATIONAL',
    degraded:    'DEGRADED PERFORMANCE',
    outage:      'SERVICE DISRUPTION',
    delayed:     'AWAITING FRESH TELEMETRY',
    stale:       'NO CONTACT FROM COLLECTOR',
    error:       'STATUS FEED UNREACHABLE'
  };

  var data = null, lastAt = null, lastState = 'operational', isFixture = false;
  var day = null;                 /* ISO date being looked back at; null = live */

  /* ── view preference ─────────────────────────────────────────── */

  function viewGet() {
    var v;
    try { v = localStorage.getItem(VIEW_KEY); } catch (e) { v = null; }
    return VIEWS.indexOf(v) > -1 ? v : 'rows';
  }
  function viewSet(v) {
    if (VIEWS.indexOf(v) < 0) return false;
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
    if (fold) fold.open = true;   /* switching layout is pointless behind a closed fold */
    paint();
    viewChips();
    return true;
  }
  function viewNext() {
    var i = VIEWS.indexOf(viewGet());
    viewSet(VIEWS[(i + 1) % VIEWS.length]);
    return viewGet();
  }

  /* ── shared bits ─────────────────────────────────────────────── */

  function ago(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + 's ago';
    var m = Math.round(s / 60);
    if (m < 60) return m + 'm ago';
    var h = Math.round(m / 60);
    return h < 48 ? h + 'h ago' : Math.round(h / 24) + 'd ago';
  }

  /* How much of the window has actually been measured. A page that has been
     collecting for a week must not draw ninety days of bar with eighty-three
     of them blank, or caption a seven-day figure "90-DAY". The bar covers
     the measured span (never fewer than MIN_SLOTS, so day one is not a
     single fat block) and grows a tick a day until the window is full. */
  var MIN_SLOTS = 14;
  var span = { window: 90, measured: 90, slots: 90, since: null };
  function setSpan(d) {
    var w = d.window_days || 90, m = d.summary.measured_days;
    if (!(m > 0) || m > w) m = w;                 /* older feeds carry no count */
    span = { window: w, measured: m, slots: Math.min(w, Math.max(m, MIN_SLOTS)),
             since: d.summary.since || null };
  }
  var MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  function sinceText() {            /* "2026-09-27" -> "27 SEP", no Date parsing */
    var p = (span.since || '').split('-');
    return p.length === 3 ? (+p[2]) + ' ' + MONTHS[(+p[1]) - 1] : '';
  }
  function barLabel() { return 'LAST ' + span.slots + ' DAYS'; }
  function figureLabel() {
    if (span.measured >= span.window) return span.window + '-DAY';
    return sinceText() ? 'SINCE ' + sinceText() : span.measured + '-DAY';
  }

  /* One tick per day while that is legible; past 45 days pair them up, each
     tick taking the worse of the two so an incident can never be averaged
     away. */
  function beatBar(all, cls) {
    var bar = el('div', 'beats' + (cls ? ' ' + cls : ''));
    bar.setAttribute('aria-hidden', 'true');
    var beats = all.slice(-span.slots), step = beats.length > 45 ? 2 : 1;
    var sel = day ? beats.length - 1 - daysBack() : -1;
    for (var i = 0; i < beats.length; i += step) {
      var a = beats[i], b = step === 2 ? beats[i + 1] : a;
      var v = (a == null || b == null) ? (a == null ? b : a) : Math.min(a, b);
      var t = el('i', 'beat-t');
      t.setAttribute('data-b',
        v == null ? 'n' : v >= CLEAR ? 'ok' : v >= ROUGH ? 'warn' : 'bad');
      if (sel >= i && sel < i + step) t.setAttribute('data-sel', '1');
      bar.appendChild(t);
    }
    return bar;
  }

  var CLEAR = 0.999, ROUGH = 0.9;   /* a day's colour, in the bars and looking back */
  var pct = function (n) { return n == null ? '\u2014' : n.toFixed(2) + '%'; };
  var dot = function (state) { return el('span', 'dot s-' + state); };

  /* ── looking back ────────────────────────────────────────────── */
  /* Every push carries one value per service per day, so an earlier day can
     be redrawn from what is already here. It is a day's total and nothing
     finer, and it covers services only: host load was never kept. */

  var DAY = 86400000;
  var iso = function (ms) { return new Date(ms).toISOString().slice(0, 10); };
  var lastDay = function () { return Date.parse(data.generated_at.slice(0, 10)); };
  function daysBack() { return day ? Math.round((lastDay() - Date.parse(day)) / DAY) : 0; }
  function dayText(d) { var p = d.split('-'); return (+p[2]) + ' ' + MONTHS[p[1] - 1] + ' ' + p[0]; }

  function dayState(v) { return v == null ? 'none' : v >= CLEAR ? 'up' : v >= ROUGH ? 'degraded' : 'down'; }

  /* the feed as it would read for that one day */
  function asOf(d) {
    var back = daysBack(), all = [], hit = 0;
    var cats = d.categories.map(function (c) {
      var seen = [];
      var svcs = c.services.map(function (s) {
        var v = s.beats[s.beats.length - 1 - back];
        if (v === undefined) v = null;
        if (v != null) { seen.push(v); if (v < CLEAR) hit++; }
        return { label: s.label, state: dayState(v), uptime: v == null ? null : 100 * v, beats: s.beats };
      });
      all = all.concat(seen);
      var worst = seen.length ? Math.min.apply(null, seen) : null;
      return { id: c.id, label: c.label, services: svcs, beats: c.beats, uptime: mean(seen),
               state: { none: 'none', up: 'operational', degraded: 'degraded', down: 'outage' }[dayState(worst)] };
    });
    return { categories: cats, window_days: d.window_days, measured: all.length, hit: hit, uptime: mean(all),
             summary: { services: d.summary.services } };
  }
  function mean(a) {
    return a.length ? 100 * a.reduce(function (x, y) { return x + y; }, 0) / a.length : null;
  }

  var look = $('[data-look]'), range = $('[data-look-range]');
  function lookTo(back) {
    if (!data) return;
    back = Math.max(0, Math.min(span.measured - 1, back));
    day = back ? iso(lastDay() - back * DAY) : null;
    if (day && fold) fold.open = true;
    repaint();
  }
  function paintLook(past) {
    if (!look) return;
    look.hidden = span.measured < 2;
    var back = daysBack(), max = span.measured - 1;
    range.max = max; range.value = max - back;
    range.setAttribute('aria-valuetext', day ? dayText(day) : 'now');
    $('[data-look-prev]').disabled = back >= max;
    $('[data-look-next]').disabled = !back;
    $('[data-look-now]').hidden = !day;
    look.setAttribute('data-past', day ? '1' : '0');
    $('[data-look-day]').textContent = day ? dayText(day) : 'NOW';
    /* a day the collector itself was off for part of is not a clean day */
    var cov = data.coverage && data.coverage[data.coverage.length - 1 - back];
    $('[data-look-note]').textContent = !day
      ? 'Slide to any day since ' + dayText(iso(lastDay() - max * DAY)).replace(/[A-Z]{3}/, function (m) { return m[0] + m.slice(1).toLowerCase(); }) + '.'
      : (!past.measured ? 'Nothing was measured that day.'
        : past.hit ? past.hit + (past.hit === 1 ? ' service' : ' services') + ' had downtime.'
        : 'No downtime recorded.') +
        (past.measured && cov != null && cov < 0.9
          ? ' Only ' + Math.round(cov * 24) + ' of 24 hours were measured.' : '');
  }
  if (look) {
    range.addEventListener('input', function () { lookTo(range.max - range.value); });
    $('[data-look-prev]').addEventListener('click', function () { lookTo(daysBack() + 1); });
    $('[data-look-next]').addEventListener('click', function () { lookTo(daysBack() - 1); });
    $('[data-look-now]').addEventListener('click', function () { lookTo(0); range.focus(); });
  }

  /* a service added later than the rest says so, or its 100% reads as 90 days */
  function sinceNote(s) {
    var first = -1;
    for (var i = 0; i < s.beats.length && first < 0; i++) if (s.beats[i] != null) first = i;
    var ago = s.beats.length - 1 - first;
    if (first < 0 || ago >= span.measured - 1) return null;
    var p = iso(lastDay() - ago * DAY).split('-');
    return 'since ' + (+p[2]) + ' ' + MONTHS[p[1] - 1].toLowerCase();
  }

  /* ── view: rows (default) ────────────────────────────────────── */

  function viewRows(box, d) {
    var head = el('div', 'rowsHead');
    head.appendChild(el('span', null, 'SERVICE HEALTH'));
    head.appendChild(el('span', 'rowsHead__bar', barLabel()));
    head.appendChild(el('span', 'rowsHead__pct', day ? 'THAT DAY' : 'UPTIME'));
    box.appendChild(head);

    d.categories.forEach(function (c) {
      var sec = el('div', 'cat');
      var top = el('button', 'cat__top');
      top.appendChild(el('i', 'caret'));
      top.appendChild(dot(c.state));
      top.appendChild(el('span', 'cat__name', c.label));
      top.appendChild(beatBar(c.beats));
      top.appendChild(el('span', 'cat__pct', pct(c.uptime)));
      sec.appendChild(top);

      var list = el('div', 'svcs');
      c.services.forEach(function (s) {
        var r = el('div', 'svcrow');
        r.appendChild(dot(s.state));
        r.appendChild(el('span', 'svcrow__name', s.label));
        var note = day ? (s.state === 'none' ? 'not measured yet' : null) : sinceNote(s);
        if (note) r.appendChild(el('span', 'svcrow__since', note));
        r.appendChild(el('span', 'svcrow__pct', pct(s.uptime)));
        list.appendChild(r);
      });
      sec.appendChild(list);
      foldGroup(sec, top, list, c);
      box.appendChild(sec);
    });
  }

  /* A group is one line until it is opened. Looking back at a day with trouble
     opens the groups that had it, unless you closed them on that same day. */
  var opened = {};
  function foldGroup(sec, top, list, c) {
    var set = function (on) { sec.className = on ? 'cat open' : 'cat'; top.setAttribute('aria-expanded', String(on)); };
    list.id = 'svcs-' + c.id; top.type = 'button'; top.setAttribute('aria-controls', list.id);
    set(opened[c.id] === true || (!!day && /degraded|outage/.test(c.state) && opened[c.id] !== day));
    top.addEventListener('click', function () {
      var on = sec.className === 'cat';
      opened[c.id] = on || day; set(on); allWord();
    });
  }
  var allBtn = $('[data-all]');
  function shownOpen() {
    return !!data && (day ? asOf(data) : data).categories.every(function (c) {
      return opened[c.id] === true || (!!day && /degraded|outage/.test(c.state) && opened[c.id] !== day);
    });
  }
  function allWord() {
    if (!allBtn) return;
    allBtn.hidden = viewGet() !== 'rows';
    allBtn.textContent = shownOpen() ? 'close all' : 'open all';
  }
  function openAll() {
    if (!data) return;
    var on = !shownOpen();
    if (fold) fold.open = true;
    data.categories.forEach(function (c) { opened[c.id] = on || day; });
    paint();
  }
  if (allBtn) allBtn.addEventListener('click', openAll);

  /* ── view: terminal ──────────────────────────────────────────── */

  function viewTerminal(box, d) {
    var t = el('div', 'term');
    t.appendChild(el('div', 'term__cmd', '$ lab status ' + (day ? '--on ' + day : '--all')));

    d.categories.forEach(function (c) {
      var g = el('div', 'term__grp');
      var up = c.services.filter(function (s) { return s.state === 'up'; }).length;

      var h = el('div', 'term__cat');
      h.appendChild(dot(c.state));
      h.appendChild(el('span', 'term__unit', c.id));
      h.appendChild(el('span', 'term__meta',
        'active (' + up + '/' + c.services.length + ')'));
      h.appendChild(el('span', 'term__pct', pct(c.uptime)));
      g.appendChild(h);

      c.services.forEach(function (s) {
        var r = el('div', 'term__svc');
        r.appendChild(el('span', 'term__name', s.label.toLowerCase()));
        var st = el('span', 'term__st', s.state === 'none' ? 'not measured' : s.state);
        st.setAttribute('data-s', s.state);
        r.appendChild(st);
        r.appendChild(el('span', 'term__pct', pct(s.uptime)));
        g.appendChild(r);
      });
      t.appendChild(g);
    });

    t.appendChild(el('div', 'term__foot',
      d.categories.length + ' categories, ' + d.summary.services +
      ' services, ' + (span.measured < span.window
        ? 'measured ' + span.measured + 'd' + (span.since ? ' since ' + span.since : '')
        : d.window_days + 'd window')));
    box.appendChild(t);
  }

  /* ── view: table ─────────────────────────────────────────────── */

  function viewTable(box, d) {
    var tb = el('div', 'tbl');
    var h = el('div', 'tbl__row tbl__row--head');
    ['SERVICE', 'CATEGORY', barLabel(), day ? 'THAT DAY' : 'UPTIME'].forEach(function (x, i) {
      h.appendChild(el('span', 'tbl__c tbl__c--' + i, x));
    });
    tb.appendChild(h);

    d.categories.forEach(function (c) {
      c.services.forEach(function (s) {
        var r = el('div', 'tbl__row');
        var n = el('span', 'tbl__c tbl__c--0');
        n.appendChild(dot(s.state));
        n.appendChild(el('span', null, s.label));
        r.appendChild(n);
        r.appendChild(el('span', 'tbl__c tbl__c--1', c.label));
        var b = el('span', 'tbl__c tbl__c--2');
        b.appendChild(beatBar(s.beats, 'beats--sm'));
        r.appendChild(b);
        r.appendChild(el('span', 'tbl__c tbl__c--3', pct(s.uptime)));
        tb.appendChild(r);
      });
    });
    box.appendChild(tb);
  }

  /* ── view: cards ─────────────────────────────────────────────── */

  function viewCards(box, d) {
    var grid = el('div', 'lcards');
    d.categories.forEach(function (c) {
      var k = el('div', 'lcard');
      var h = el('div', 'lcard__h');
      h.appendChild(dot(c.state));
      h.appendChild(el('span', 'lcard__name', c.label));
      k.appendChild(h);

      k.appendChild(el('div', 'lcard__n', pct(c.uptime)));
      k.appendChild(beatBar(c.beats, 'beats--wide'));
      k.appendChild(el('div', 'lcard__meta',
        c.services.length + (c.services.length === 1 ? ' service · ' : ' services · ') +
        ({ operational: day ? 'no downtime' : 'all operational', none: 'not measured' }[c.state] ||
         (day ? 'had downtime' : c.state))));

      var chips = el('div', 'lcard__chips');
      c.services.forEach(function (s) {
        chips.appendChild(el('span', 'chip', s.label));
      });
      k.appendChild(chips);
      grid.appendChild(k);
    });
    box.appendChild(grid);
  }

  var RENDER = {
    rows: viewRows, terminal: viewTerminal, table: viewTable, cards: viewCards
  };

  /* ── chrome ──────────────────────────────────────────────────── */

  function effectiveState(feedState, age) {
    if (isFixture)     return feedState;
    if (age > STALE)   return 'stale';
    if (age > DELAYED) return 'delayed';
    return feedState;
  }

  function paintStat() {
    var box = $('.cats__live');
    if (!box) return;
    var age = lastAt ? (Date.now() - lastAt.getTime()) : Infinity;
    var st  = lastAt ? effectiveState(lastState, age) : lastState;
    box.setAttribute('data-state', st);
    $('[data-stat-text]').textContent = STATE_TEXT[st] || STATE_TEXT.error;
    /* never let sample numbers pass as measured ones */
    $('[data-stat-age]').textContent =
      isFixture ? '· sample data, collector not yet connected'
                : (lastAt ? '· ' + ago(age) : '');
  }

  function vitals(sum, past) {
    var box = $('[data-vitals]');
    box.textContent = '';
    (past
      ? [[past.measured, 'SERVICES'], [past.hit, 'HAD DOWNTIME'], [pct(past.uptime), 'THAT DAY']]
      : [[sum.services, 'SERVICES'], [sum.nodes, 'GUESTS'],
         [pct(sum.uptime), figureLabel()],
         [sum.gpus, sum.gpus === 1 ? 'GPU' : 'GPUS']]).forEach(function (v) {
      var d = el('div', 'vital');
      d.appendChild(el('div', 'vital__n', String(v[0])));
      d.appendChild(el('div', 'vital__k', v[1]));
      box.appendChild(d);
    });
  }

  /* host vitals — what the machine is doing now, as the first and biggest thing.
     The figures are drawn in blocks, six high. */
  var GLYPHS = {"0": ".##. #..# #..# #..# #..# .##.", "1": ".#. ##. .#. .#. .#. ###", "2": ".##. #..# ...# ..#. .#.. ####", "3": "###. ...# .##. ...# ...# ###.", "4": "#..# #..# #..# #### ...# ...#", "5": "#### #... ###. ...# ...# ###.", "6": ".##. #... ###. #..# #..# .##.", "7": "#### ...# ..#. ..#. .#.. .#..", "8": ".##. #..# .##. #..# #..# .##.", "9": ".##. #..# #..# .### ...# .##.", ",": ".. .. .. .. .# #.", ".": ". . . . . #", "%": "#...# ...#. ..#.. .#... #...# .....", "—": ".... .... .... #### .... ...."};
  var SVG = 'http://www.w3.org/2000/svg';
  function big(text) {
    var d = el('div', 'tile__n'), rows = ['', '', ''], x = 0;
    text.split('').forEach(function (c) {
      var g = (GLYPHS[c] || GLYPHS['—']).split(' ');
      g.forEach(function (line, y) {
        for (var i = 0; i < line.length; i++) if (line[i] === '#') rows[y >> 1] += 'M' + (x + i) + ' ' + y + 'h1v1h-1z';
      });
      x += g[0].length + 1;
    });
    if (document.createElementNS) {
      var svg = document.createElementNS(SVG, 'svg'), scale = document.createElementNS(SVG, 'g');
      var set = { 'class': 'px', viewBox: '0 0 ' + (x - 1) * 6 + ' 42', width: ((x - 1) * .6).toFixed(1) + 'em', height: '4.26em', preserveAspectRatio: 'none', 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' };
      Object.keys(set).forEach(function (k) { svg.setAttribute(k, set[k]); });
      scale.setAttribute('transform', 'scale(6 7)');
      rows.forEach(function (p, i) { var e = document.createElementNS(SVG, 'path'); e.setAttribute('class', 'r' + i); e.setAttribute('d', p); scale.appendChild(e); });
      svg.appendChild(scale); d.appendChild(svg);
    }
    d.appendChild(el('span', 'sr', text));
    return d;
  }
  function hostStats(h) {
    var box = $('[data-host]'), part = $('[data-vit]');
    if (!box) return;
    if (part) part.hidden = !h;
    if (!h) { box.hidden = true; return; }
    box.textContent = '';
    var tiles = el('div', 'tiles');
    var used = function (a, z) {
      return z < 1000 ? a.toFixed(0) + ' / ' + z.toFixed(0) + ' GB' : (a / 1000).toFixed(1) + ' / ' + (z / 1000).toFixed(1) + ' TB';
    };
    var tile = function (k, n, about, hot) {
      var t = el('div', 'tile' + (hot || n >= 90 ? ' hot' : ''));
      var bar = el('span', 'track'), fill = el('i');
      bar.setAttribute('aria-hidden', 'true');
      fill.style.width = Math.max(0, Math.min(100, n)) + '%';
      bar.appendChild(fill);
      t.appendChild(el('div', 'tile__k', k)); t.appendChild(big(n.toFixed(0) + '%'));
      t.appendChild(bar); t.appendChild(el('div', 'tile__v', about));
      tiles.appendChild(t);
    };
    tile('cpu', h.cpu_pct, 'load ' + h.load1.toFixed(2) + ' on ' + h.cores + ' cores');
    if (h.gpu) tile('gpu', h.gpu.util_pct, h.gpu.temp_c + '\u00b0C \u00b7 ' + h.gpu.mem_pct.toFixed(0) + '% vram');
    tile('memory', h.mem_pct, used(h.mem_used_gb, h.mem_total_gb));
    tile('disk', h.disk_pct, h.disk_total_gb ? used(h.disk_used_gb, h.disk_total_gb) : 'in use');
    /* the backup store: red from 80%, before a full quota fails the nightly job */
    var b = h.backup;
    if (b) tile('backup', b.used_pct, used(b.used_gb, b.total_gb), b.warn);
    box.appendChild(tiles);
    if (b && b.warn) box.appendChild(el('p', 'red', 'backup store ' + b.used_pct.toFixed(0) + '% full: prune before the nightly job fails'));
    var up = $('[data-up]');
    if (up) up.textContent = 'up ' + h.uptime_days + ' days';
    box.hidden = false;
  }

  /* host spec — what the box is, under what it is doing. Static between
     pushes, so it is rendered from whatever the feed last carried. */
  function hostSpec(rows) {
    var box = $('[data-spec]');
    if (!box) return;
    var sec = $('[data-box]');
    if (sec) sec.hidden = !rows || !rows.length;
    if (!rows || !rows.length) { box.hidden = true; return; }
    box.textContent = '';
    var grid = el('div', 'spec__grid');
    rows.forEach(function (r) {
      if (!r || !r.k || !r.v) return;
      grid.appendChild(el('span', 'spec__k', r.k));
      grid.appendChild(el('span', 'spec__v', r.v));
    });
    box.appendChild(grid);
    box.hidden = false;
  }

  function incidents(list) {
    var wrap = $('[data-inc]'), box = $('[data-inc-list]');
    if (!list || !list.length) { wrap.hidden = true; return; }
    box.textContent = '';
    list.forEach(function (i) {
      var r = el('div', 'incrow');
      r.appendChild(el('span', 'incrow__date', i.date));
      r.appendChild(el('span', 'incrow__title', i.title));
      var m = i.duration_min;
      r.appendChild(el('span', 'incrow__dur',
        m >= 1440 ? (Math.round(m / 144) / 10) + 'd'
        : m >= 60 ? (Math.round(m / 6) / 10) + 'h' : m + 'm'));
      box.appendChild(r);
    });
    wrap.hidden = false;
  }

  /* everything that follows the look-back; the top line and the host stay live */
  function repaint() {
    var past = day ? asOf(data) : null;
    vitals(data.summary, past);
    paint();
    foldSummary(past || data);
    paintLook(past);
  }

  function paint() {
    if (!data) return;
    var box = $('[data-cats]');
    var v = viewGet();
    box.textContent = '';
    box.setAttribute('data-view', v);
    (RENDER[v] || viewRows)(box, day ? asOf(data) : data);
    allWord();
  }

  /* service health folds behind one line: closed, it still answers "is it
     fine?". It is open unless you closed it here before. */
  var FOLD_KEY = 'monk97:labfold';
  var FOLD_WORD = { operational: 'all operational', degraded: 'degraded', outage: 'outage' };
  function foldSummary(d) {
    var line = $('[data-fold-line]'), dots = $('[data-fold-dots]');
    if (!line || !dots) return;
    var s = d.summary;
    line.textContent = day
      ? dayText(day).toLowerCase() + ' · ' + (d.measured ? pct(d.uptime) + ' uptime' : 'not measured')
      : s.services + ' services · ' + d.categories.length + ' categories · ' +
        (FOLD_WORD[s.state] || s.state) + ' · ' + s.uptime.toFixed(2) + '% uptime';
    dots.textContent = '';
    d.categories.forEach(function (c) {
      var dot = el('span', 'dot s-' + c.state);
      dot.title = c.label + ': ' + c.state;
      dots.appendChild(dot);
    });
  }

  var fold = $('details.fold');
  if (fold) {
    try { fold.open = localStorage.getItem(FOLD_KEY) !== 'closed'; } catch (e) {}
    if (location.hash === '#services') fold.open = true;
    fold.addEventListener('toggle', function () {
      try { localStorage.setItem(FOLD_KEY, fold.open ? 'open' : 'closed'); } catch (e) {}
    });
  }

  /* the monk's round (lab-picture.js) replays each new report */
  var pictureBox = $('[data-picture]');
  var picture = pictureBox && window.LabPicture ? window.LabPicture(pictureBox) : null;
  if (picture && window.Monk) window.Monk({ page: 'lab', who: picture, host: pictureBox, at: function (h) { return { x: h.x, y: h.y, free: h.free }; } });
  /* and the dog, on the floor beside the rack */
  if (picture && window.__dog) window.__dog.put({ host: pictureBox, who: picture, at: function () { var h = picture.him(), f = h && h.free; return f ? { x: f.to - 27, y: f.floor, b: 3 } : null; } });

  function render(d) {
    data = d;
    lastAt = new Date(d.generated_at);
    lastState = d.summary.state;
    isFixture = d.fixture === true;
    setSpan(d);
    if (daysBack() < 1 || daysBack() >= span.measured) day = null;   /* it slid out of the window */
    hostStats(d.host);
    hostSpec(d.spec);
    repaint();
    incidents(d.incidents);
    paintStat();
    if (picture) picture.set(d, effectiveState(lastState, Date.now() - lastAt) !== 'stale');
  }

  function load() {
    var get = function (u) {
      return fetch(u, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    };
    get(FEED)
      .catch(function () { return get(FALLBACK); })
      .then(render)
      .catch(function () {
        lastState = 'error'; lastAt = null; paintStat();
        var box = $('[data-cats]');
        if (box && !box.firstChild) {
          box.appendChild(el('p', 'skel', 'service health is not reachable right now.'));
        }
      });
  }

  /* ── controls ────────────────────────────────────────────────── */

  /* the theme button is owned by the shared engine (site.js) */

  /* the four layouts, beside the tabs */
  var chips = $('[data-views]');
  function viewChips() {
    if (!chips) return;
    if (!chips.firstChild) {
      chips.appendChild(el('span', 'lbl', 'view'));
      VIEWS.forEach(function (v, i) {
        var b = el('button', 'chip', v + ' '), k = 'abcd'[i], s = el('span', 'key', '[' + k + ']');
        s.setAttribute('aria-hidden', 'true'); b.appendChild(s);
        b.type = 'button'; b.setAttribute('data-v', v); b.setAttribute('aria-keyshortcuts', k);
        b.addEventListener('click', function () { viewSet(v); });
        chips.appendChild(b);
      });
    }
    Array.prototype.forEach.call(chips.children, function (b) {
      if (b.className !== 'lbl') b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === viewGet()));
    });
  }
  viewChips();

  /* keys the shared engine passes on: true means it was ours */
  window.__labKeys = function (k) {
    if (k === 'v') { viewNext(); return true; }
    if (k === 'o') { if (viewGet() === 'rows') openAll(); else if (fold) fold.open = !fold.open; return true; }
    if (k === 'ArrowLeft') { lookTo(daysBack() + 1); return true; }
    if (k === 'ArrowRight') { lookTo(daysBack() - 1); return true; }
    if (k === 'Escape' && day) { lookTo(0); return true; }
    return false;
  };

  /* the console reaches these */
  window.__labView = { get: viewGet, set: viewSet, next: viewNext, all: VIEWS };

  load();
  setInterval(load, REFRESH);
  setInterval(paintStat, 1000);
})();
