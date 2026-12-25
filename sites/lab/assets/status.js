/* status.js — renders the lab health page from a sanitized feed.
   The feed carries labels, states and percentages. Nothing addressable.

   Four presentations of the same data; the choice is the visitor's and
   persists per browser. Default is `rows`. */
(function () {
  'use strict';

  var FEED     = '/api/status';   /* the Worker: latest push, or the fixture if none */
  var FALLBACK = '/status.json';  /* local preview has no Worker */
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
    paint();
    renderViewBtn();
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
      var top = el('div', 'cat__top');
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
      box.appendChild(sec);
    });
  }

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
    var grid = el('div', 'cards');
    d.categories.forEach(function (c) {
      var k = el('div', 'card');
      var h = el('div', 'card__h');
      h.appendChild(dot(c.state));
      h.appendChild(el('span', 'card__name', c.label));
      k.appendChild(h);

      k.appendChild(el('div', 'card__n', pct(c.uptime)));
      k.appendChild(beatBar(c.beats, 'beats--wide'));
      k.appendChild(el('div', 'card__meta',
        c.services.length + (c.services.length === 1 ? ' service · ' : ' services · ') +
        ({ operational: day ? 'no downtime' : 'all operational', none: 'not measured' }[c.state] ||
         (day ? 'had downtime' : c.state))));

      var chips = el('div', 'card__chips');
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

  /* host vitals — a quiet strip of meters, not a dashboard */
  function hostStats(h) {
    var box = $('[data-host]');
    if (!box) return;
    if (!h) { box.hidden = true; return; }
    box.textContent = '';
    var meter = function (k, pct, v, hot) {
      var m = el('div', 'meter');
      m.appendChild(el('span', 'meter__k', k));
      var bar = el('span', 'meter__bar'); bar.setAttribute('aria-hidden', 'true');
      var fill = el('i', 'meter__fill'); fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
      if (hot || pct >= 90) fill.setAttribute('data-hot', '1');
      bar.appendChild(fill); m.appendChild(bar);
      m.appendChild(el('span', 'meter__v', v));
      return m;
    };
    /* a code block: `$ host`, then CPU + GPU on one line, DISK + MEM on the next */
    box.appendChild(el('div', 'host__cmd', '$ host --vitals'));
    var row = el('div', 'host__row');
    row.appendChild(meter('CPU',  h.cpu_pct,  h.cpu_pct.toFixed(0) + '%'));
    if (h.gpu) row.appendChild(meter('GPU', h.gpu.util_pct, h.gpu.util_pct.toFixed(0) + '% \u00b7 ' + h.gpu.temp_c + '\u00b0C'));
    else row.appendChild(meter('LOAD', Math.min(100, 100 * h.load1 / Math.max(1, h.cores)), h.load1.toFixed(2)));
    row.appendChild(meter('DISK', h.disk_pct, h.disk_pct.toFixed(0) + '%'));
    row.appendChild(meter('MEM',  h.mem_pct,  h.mem_used_gb.toFixed(0) + ' / ' + h.mem_total_gb.toFixed(0) + ' GB'));
    /* the backup store: red from 80%, before a full quota fails the nightly job */
    var b = h.backup;
    if (b) row.appendChild(meter('BKUP', b.used_pct, b.used_gb.toFixed(0) + ' / ' + b.total_gb.toFixed(0) + ' GB', b.warn));
    box.appendChild(row);
    var bits = ['load ' + h.load1.toFixed(2) + ' on ' + h.cores + ' cores', 'up ' + h.uptime_days + 'd'];
    if (h.gpu && h.gpu.model) bits.push(h.gpu.model + ' \u00b7 ' + h.gpu.mem_pct.toFixed(0) + '% vram');
    box.appendChild(el('div', 'host__line', '# ' + bits.join('  \u00b7  ')));
    if (b && b.warn) box.appendChild(el('div', 'host__line host__line--warn',
      '! backup store ' + b.used_pct.toFixed(0) + '% full \u2014 prune before the nightly job fails'));
    box.hidden = false;
  }

  /* host spec — what the box is, under what it is doing. Static between
     pushes, so it is rendered from whatever the feed last carried. */
  function hostSpec(rows) {
    var box = $('[data-spec]');
    if (!box) return;
    if (!rows || !rows.length) { box.hidden = true; return; }
    box.textContent = '';
    box.appendChild(el('div', 'host__cmd', '$ host --spec'));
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
  }

  /* service health folds behind one line: closed, it still answers "is it
     fine?"; the full breakdown is a click away */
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

  var fold = $('details.fold');   /* the architecture row above it is a .fold too, but a link */
  if (fold) {
    try { if (localStorage.getItem(FOLD_KEY) === 'open') fold.open = true; } catch (e) {}
    if (location.hash === '#services') fold.open = true;
    fold.addEventListener('toggle', function () {
      try { localStorage.setItem(FOLD_KEY, fold.open ? 'open' : 'closed'); } catch (e) {}
    });
  }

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

  var viewBtn = $('.viewsw'), viewVal = $('.viewsw__val');
  function renderViewBtn() {
    if (!viewBtn) return;
    if (viewVal) viewVal.textContent = viewGet();
    viewBtn.setAttribute('aria-label', 'Layout: ' + viewGet() + '. Activate to change.');
  }
  if (viewBtn) {
    renderViewBtn();
    /* switching layout is pointless behind a closed fold, so open it */
    viewBtn.addEventListener('click', function () { if (fold) fold.open = true; viewNext(); });
  }

  var rail = $('.rail');
  if (rail) {
  }

  /* the console reaches these */
  window.__labView = { get: viewGet, set: viewSet, next: viewNext, all: VIEWS };

  load();
  setInterval(load, REFRESH);
  setInterval(paintStat, 1000);
})();
