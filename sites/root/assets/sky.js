/* sky.js: the living background of the home page.
 *
 * A small landscape behind the terminal, drawn in the logo's own blocks. The light follows the
 * visitor's clock. The time is written in the sky: by day a flock of birds holds the shape of the
 * numbers, by night the stars do. Once a minute the ones that have to move, move.
 *
 * Three slow layers (sky, hills, meadow) are repainted once a minute and only slid when the page
 * scrolls. One quick layer holds what moves: birds, stars, the monk. No library, no pictures, no
 * request to anyone, and no style attributes (everything is set through the DOM).
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return x < a ? a : x > b ? b : x; };
  var mix = function (a, b, k) { return a + (b - a) * k; };
  var ease = function (k) { k = clamp(k); return k * k * (3 - 2 * k); };
  var hex = function (s) { return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
  var blend = function (a, b, k) { return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
  var css = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; };
  var u32 = function (c, a) { return ((a === undefined ? 255 : a) << 24 | (c[2] | 0) << 16 | (c[1] | 0) << 8 | (c[0] | 0)) >>> 0; };
  /* the same "random" numbers every time */
  var rnd = function (n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  var bump = function (x, seed) { var i = Math.floor(x), f = ease(x - i); return mix(rnd(i + seed), rnd(i + 1 + seed), f) * 2 - 1; };
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (n) { return (n + 0.5) / 16; });

  /* ---- colors: each hour in both themes ---- */
  var NAMES = ['top', 'mid', 'low', 'far', 'h2', 'h3', 'near', 'ink', 'star', 'glow'];
  var set = function (s) { var o = {}; s.split(' ').forEach(function (h, i) { o[NAMES[i]] = hex(h); }); return o; };
  var LOOK = {
    dark: {
      night: set('0b0c17 15193a 32376b 282c5c 1f2248 181a36 11121f cdd6f4 f9e2af b4befe'),
      dawn:  set('1b1e40 5b4a82 f2a894 85618f 57467a 372f58 1a1a2f f3f1ff f9e2af ffd3a8'),
      day:   set('18335c 2f679b 8fc8dc 4f8bab 376c89 254d62 14282f f4f8ff f9e2af fff0c4'),
      dusk:  set('1c1c40 6b4078 fca36f 8c537c 5b3d6b 372c4f 1a1829 fff3ea f9e2af ffc58a')
    },
    light: {
      night: set('97a4dd bac4ef e4e0f6 a9b0dc 919acb 7c85b8 69729f 33354a 3a46b4 ffffff'),
      dawn:  set('b4c6f3 f0cfe2 ffdcbd d2b4d3 b29fc9 938cba 7a7aa5 33354a 3a46b4 fff3d8'),
      day:   set('86bdf0 b9dcf8 eef8fc a6cbe2 83b6c6 66a497 4d8b72 2b2d42 3a46b4 fffbe6'),
      dusk:  set('aaa9e6 f2b7c8 ffc48c d09db8 a985b1 8371a1 6a608f 33354a 3a46b4 ffe9b8')
    }
  };
  /* what the ground is made of in each place, by day; dawn and dusk take less of it, night none */
  var GROUND = {
    bay: { light: ['a7bfda', '9db7c4', 'd9bd74', 'c2a052'], dark: ['4a7ba0', '3b6680', '6a5c37', '2c2819'],
           green: { light: ['a7bfda', '94bcb4', '86b172', '659a58'], dark: ['4a7ba0', '356a6c', '3a5f3f', '17291f'] } },
    both: { light: ['abb9d2', 'b0b0a8', 'cdb673', 'ab9d55'], dark: ['4f7c9e', '4a626b', '5f5535', '28271a'],
            green: { light: ['abb9d2', 'a2b5ac', '9ab26d', '739850'], dark: ['4f7c9e', '44646a', '44583a', '1a291c'] } },
    hyderabad: { light: ['b9b9cc', 'c4ab98', 'b0a872', '8c9455'], dark: ['5c7c97', '6b6067', '524c35', '20241a'] }
  };
  function light(keys, set, m) {
    for (var i = 1; i < keys.length - 1 && m > keys[i][0]; i++);
    var a = keys[i - 1], b = keys[i], k = ease((m - a[0]) / (b[0] - a[0] || 1)), o = {};
    NAMES.forEach(function (n) { o[n] = blend(set[a[1]][n], set[b[1]][n], k); });
    return o;
  }
  var HUES = ['far', 'h2', 'h3', 'near'];

  /* ---- the sun, without asking where anyone is ----
   * The clock change says which half of the world this is (none: near the equator, twelve hours
   * of day), the date does the rest. Good to about half an hour in most places. */
  function sun(d) {
    var y = d.getFullYear(), jan = new Date(y, 0, 1).getTimezoneOffset(), jul = new Date(y, 6, 1).getTimezoneOffset();
    var n = Math.round((new Date(y, d.getMonth(), d.getDate()) - new Date(y, 0, 1)) / 864e5) + 1;
    var tilt = -0.409 * Math.cos(2 * Math.PI * (n + 10) / 365), lat = jan === jul ? 0 : jan > jul ? 0.66 : -0.66;
    var half = Math.acos(clamp(-Math.tan(lat) * Math.tan(tilt), -1, 1)) / Math.PI * 720 + 4;
    var noon = 726 + (jan !== jul && d.getTimezoneOffset() === Math.min(jan, jul) ? 60 : 0);
    return { rise: Math.round(noon - half), set: Math.round(noon + half) };
  }
  /* 0 new, 0.5 full */
  var moonAge = function (d) { return ((((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588) + 29.530588) % 29.530588 / 29.530588; };

  /* ---- the numbers, five blocks by seven ---- */
  var FONT = {
    0: '01110 10001 10001 10001 10001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
    2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
    4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '01110 10000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00010 00100 00100 00100',
    8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00001 01110'
  };
  var TWELVE = (function () { try { return !!new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) { return true; } })();
  function word(s) {
    var list = [], w = s.length * 6 - 1;
    s.split('').forEach(function (ch, n) { FONT[ch].split(' ').forEach(function (row, y) { for (var i = 0; i < 5; i++) if (row[i] === '1') list.push({ gx: n * 6 + i - w / 2, gy: y - 3, colon: 0 }); }); });
    return list;
  }
  function dots(h, m) { var hh = String(TWELVE ? h % 12 || 12 : h); return figures((TWELVE ? hh : ('0' + hh).slice(-2)) + ':' + ('0' + m).slice(-2)); }
  function figures(s) {
    var list = [], x = 0;
    s.split('').forEach(function (ch) {
      if (ch === ':') { list.push([x, 2, 1], [x, 4, 1]); x += 2; return; }
      FONT[ch].split(' ').forEach(function (row, y) { for (var i = 0; i < 5; i++) if (row[i] === '1') list.push([x + i, y, 0]); });
      x += 6;
    });
    var w = x - 2;
    return list.map(function (d) { return { gx: d[0] - w / 2, gy: d[1] - 3, colon: d[2] }; });
  }
  /* neighbors in a number, for the thin lines between stars; a diagonal only where nothing straighter joins them */
  function lines(list) {
    var at = {}, l = [];
    list.forEach(function (d, i) { if (!d.colon) at[d.gx + ',' + d.gy] = i; });
    list.forEach(function (d, i) {
      if (d.colon) return;
      var g = function (x, y) { return at[(d.gx + x) + ',' + (d.gy + y)]; }, r = g(1, 0), b = g(0, 1), e = g(1, 1), w = g(-1, 1);
      if (r !== undefined) l.push([i, r]);
      if (b !== undefined) l.push([i, b]);
      if (e !== undefined && r === undefined && b === undefined) l.push([i, e]);
      if (w !== undefined && b === undefined && g(-1, 0) === undefined) l.push([i, w]);
    });
    return l;
  }

  /* ---- small drawings, one letter per block ---- */
  var WING = [['#...#', '##.##', '.###.'], ['.....', '##.##', '.###.'], ['..#..', '.###.', '##.##']];
  var SIT = ['.##.', '.###', '###.', '.#..'], NAP = ['....', '.##.', '####', '.##.'];
  var MONK_T = [[5, 0, 3], [4, 1, 5], [4, 2, 5], [5, 3, 3], [1, 8, 2], [10, 8, 2]];
  var MONK_R = [[3, 4, 7], [2, 5, 9], [2, 6, 2], [5, 6, 3], [9, 6, 2], [2, 7, 2], [5, 7, 3], [9, 7, 2], [5, 8, 3], [1, 9, 11], [0, 10, 13]];
  /* His day. Each line is a start (24-hour clock) and what he does from then on. */
  var DAYS = {
    week: [[0, 'sleep'], [5, 'meditate'], [6, 'workout'], [7, 'run'], [8, 'traffic'], [10, 'desk'], [12, 'walk'], [12.5, 'eat'], [13.5, 'desk'], [16, 'nerd'],
           [17, 'traffic'], [19, 'cook'], [20, 'eat'], [21, 'tv'], [22, 'nerd'], [23, 'book'], [23.5, 'phone']],
    end:  [[0, 'sleep'], [7, 'meditate'], [8, 'run'], [9, 'workout'], [10, 'cook'], [11, 'eat'], [12, 'nerd'], [13, 'lazy'], [14, 'book'], [15, 'phone'], [15.5, 'walk'],
           [16.5, 'lazy'], [18, 'cook'], [19.5, 'eat'], [20.5, 'tv'], [22, 'nerd'], [23, 'book'], [23.5, 'phone']]
  };
  /* the last hour of sun belongs to the camera, unless he's stuck in traffic */
  function does(m, dow, sunset, seed, trip, fest) {
    var X = window.SkyDays, F = X && fest ? X.FEST[fest] : null, end = dow === 0 || dow === 6, list = X && end && (!F || trip) ? X.weekend(seed, trip) : DAYS[end || (F && F.off) ? 'end' : 'week'], at = list[0][1], own = null;
    list.forEach(function (l) { if (m >= l[0] * 60) at = l[1]; });
    if (F && F.plan) F.plan.forEach(function (l) { if (m >= l[0] * 60 && m < l[1] * 60) own = l[2]; });
    return own || (at !== 'traffic' && at !== 'trip' && m >= sunset - 55 && m < sunset + 8 ? 'photo' : at);
  }
  var SAYS = { sleep: 'asleep', meditate: 'meditating', workout: 'lifting weights', run: 'out for a run', traffic: 'stuck in traffic', desk: 'at the desk', walk: 'walking to lunch', eat: 'eating', nerd: 'nerding out',
    cook: 'cooking', tv: 'watching TV', book: 'reading', phone: 'scrolling', lazy: 'lazing about', photo: 'taking photos', write: 'writing', build: 'building something', race: 'keeping his uptime' };
  var says = function (k) { return SAYS[k] || (window.SkyDays && window.SkyDays.SAYS[k]) || k; };
  /* poses, one letter per block: t skin, p robe, s steel, n wood, b blue, w white, k dark */
  var POSE = {
    up: ['ss.........ss', 'ssnnnnnnnnnss', 'sst.......tss', '..p..ttt..p..', '..p.ttttt.p..', '..pp.ttt.pp..', '...ppppppp...', '....ppppp....', '....ppppp....', '....ppppp....', '....pp.pp....', '....pp.pp....', '....tt.tt....'],
    down: ['.....ttt.....', '....ttttt....', '....ttttt....', 'ss...ttt...ss', 'ssnntnnntnnss', 'ssp.ppppp.pss', '..ppppppppp..', '....ppppp....', '....ppppp....', '....ppppp....', '....pp.pp....', '....pp.pp....', '....tt.tt....'],
    run: [['....ttt....', '...bbbbb...', '...ttttt...', '....ttt....', '...pppp....', '.tpppppp.t.', '..p.ppp.p..', '....ppp....', '...ppppp...', '..pp...pp..', '.tp.....p..', '.t......tt.'],
          ['....ttt....', '...bbbbb...', '...ttttt...', '....ttt....', '...pppp....', '..ppppppt..', '..t.ppp....', '....ppp....', '....pppp...', '...pp..p...', '...t...pt..', '...t.......'],
          ['....ttt....', '...bbbbb...', '...ttttt...', '....ttt....', '...pppp....', '..pppppp...', '..ptppp....', '....ppp....', '....ppp....', '....pp.....', '....pt.....', '....tt.....'],
          ['....ttt....', '...bbbbb...', '...ttttt...', '....ttt....', '...pppp....', '..ppppppt..', '.t..ppp....', '....ppp....', '...pppp....', '...p..pp...', '..tp...t...', '..t....t...']],
    walk: [['....ttt....', '...ttttt...', '...ttttt...', '....ttt....', '...ppppp...', '..ppppppp..', '..p.ppp.p..', '..t.ppp.t..', '....ppp.nnn', '...ppppp.nnn', '...pp.pp.nnn', '..tt...tt..'],
           ['....ttt....', '...ttttt...', '...ttttt...', '....ttt....', '...ppppp...', '..ppppppp..', '..p.ppp.p..', '..t.ppp.t..', '....ppp.nnn', '....ppp..nnn', '....ppp..nnn', '....ttt....']],
    stand: ['....ttt....', '...ttttt...', '...ttttt...', '....ttt....', '...ppppp...', '..ppppppp..', '..ppppppp..', '...ppppp...', '...ppppp...', '...ppppp...', '...pp.pp...', '...pp.pp...', '...tt.tt...']
  };
  /* cars, facing right: r body, g glass, k tire, y lamp, e tail lamp */
  var CARS = [
    ['.....rrrrrrr.......', '....rggrrgggr......', '...rgggrrggggr.....', '.rrrrrrrrrrrrrrrr..', 'errrrrrrrrrrrrrrrry', 'rrrrrrrrrrrrrrrrrrr', '..kkk........kkk...', '..kkk........kkk...'],
    ['.rrrrrrrrrrrrrrr...', '.rgggrgggrgggrggr..', '.rgggrgggrgggrgggr.', '.rrrrrrrrrrrrrrrrr.', 'errrrrrrrrrrrrrrrry', 'rrrrrrrrrrrrrrrrrrr', '..kkk........kkk...', '..kkk........kkk...'],
    ['......rrrrr........', '....rrgggggr.......', '..rrrrgggggrr......', '.rrrrrrrrrrrrrrrr..', 'errrrrrrrrrrrrrrrry', '.rrrrrrrrrrrrrrrrr.', '..kkk........kkk...', '..kkk........kkk...']
  ];
  var AUTO = ['....yyyyyyyy...', '...y........y..', '...y..ggg..g.y.', '..zz..ggg..g.z.', 'ezzzzzzzzzzzzzy', '.zzzzzzzzzzzzz.', '..kk.......kk..', '..kk.......kk..'];
  var HOUSE = ['....rrr.....m', '..rrrrrrr...m', 'rrrrrrrrrrr.m', '.wwwwwwwww.gm', '.wllwwwllw.wm', '.wllwdwllw.gm', '.wwwwdwwww.ww'];

  /* one hand raised, one at the shoulder, the robe in long folds */
  var BUDDHA = '......d...... .....ddd..... ....ddddd.... ....lllmd.... ....lllmd.... .l..lllmd.... .ll..llm..... .ll..lmm..... .llmllllmmm.. .lmdlllmllmm. .lmdllmlllkmm .lmdmllmllkmm .lmdlmmlmdkmm .lmmllmmmdkmm ..mmmllmmdkmm ...mlmmlmdkmm ...dllmmmdkm. ...lmllmmdkm. ...llmmlmdkm. ...lllmmmdkm. ...lmllmmdkm. ...llmmlmdkm. ...lllmmmdkm. ...lmllmmdkm. ...llmmmmdkm. ...lllmmmdkm. ...lmlmmmdkd. ...llmmmmdkd. ...lllllmmd.. ....llkllk...'.split(' ');

  /* one for each project, in the order of the page: # its color, o darker */
  var THING = [
    ['##########', '#kkkkkkkk#', '#kgkwwkkk#', '#kgkykkkk#', '#kgkwwwkk#', '#kkkkkkkk#', '##########', '...oooo...'],                 /* a terminal */
    ['.......##.', '.k....####', '###..#####', '#w##.##o##', '.###.##o#.', '..#####o#.', '..######..', '.oo.ooo...'],                 /* a squirrel */
    ['.########.', '##########', '#w#ww#w#w#', '#w#ww#w#w#', '##########', '.########.', '..##......', '..#.......'],                 /* something said */
    ['..........', 's#########', 's#oo##oo##', 's#o#oo#o##', 's#oo##oo##', 's#########', 's.yyyyyyy.', 's.........'],                 /* a graphics card */
    ['.......##.', '.......##.', '....##.##.', '....##.##.', '.##.##.##.', '.##.##.##.', '.##.##.##.', 'oooooooooo'],                 /* a status chart */
    ['##########', '#oooooooo#', '#owwwowwo#', '#owoowoow#', '#oowwowwo#', '#oooooooo#', '##########', '.oo....oo.'],                 /* a vault */
    ['##########', '#ww#ww#ww#', '##########', '#ww#ww#yy#', '##########', '#ww#yy#ww#', '##########', '..........'],                 /* a sheet */
    ['....##....', '...####...', '...####...', '..######..', '.########.', '.#.####.#.', '..######..', '##########']                  /* the monk himself */
  ];

  window.Sky = function (opt) {
    var stage = opt.stage, mid = opt.mid, pane = opt.pane, place = opt.place || 'both', small = matchMedia('(max-width: 899px)'), os = matchMedia('(prefers-reduced-motion: reduce)');
    var NEAR = 0.18, BIRDS = 72, C = 4, W = 0, H = 0, G = {}, P, L = {}, K = null;
    var doing = '', was = '', since = -9, dow = null, given = null, step = 1, held = false, tm = 1, tmTo = 1, sun_, night = 0;
    var birds = [], stars = [], D = [], J = [], key = '', cam = 0, up = 0, clock = 0, last = 0, raf = 0, busy = 0, drawn = 0, dirty = true;
    var ptr = { x: -999, y: -999, t: -9 }, fest = null, festSet, trip = null, wx = opt.weather || 'clear', gale = 0, blown = 0, spin = 0, sol = null, puff = 3, india = new Date().getTimezoneOffset() === -330;
    var seedOf = function (d) { return d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(); };
    var plan = function (m, d) { return does(m, dow === null ? d.getDay() : dow, sun(d).set, seedOf(d), trip, festSet === undefined ? (window.SkyDays ? window.SkyDays.fest(d, india) : null) : festSet); };

    var still = function () { return held || os.matches || root.getAttribute('data-motion') === 'reduced'; };
    var layer = function (n) { var c = document.createElement('canvas'); c.className = 'sky__' + n; stage.appendChild(c); return { c: c, x: c.getContext('2d') }; };
    (opt.act ? ['sky', 'far', 'h3', 'near', 'live'] : ['sky', 'air', 'far', 'h3', 'mist', 'near', 'live']).forEach(function (n) { L[n] = layer(n); });
    var picked = { i: 0, c: null, since: -9 };
    /* run.js drives him for a while: what it draws instead. And where he is, for whoever wants to talk to him */
    var own = null, him = { x: 0, y: 0, far: false, ride: null };
    /* now and then he turns around and waves: since when, and which part is being drawn (1 only his things, 2 only him).
       Whoever is on the move, or has his hands full, doesn't */
    var waved = -99, WAVE = 2.7, part = 0, SITS = /^(meditate|eat|book|tv|write|camp|sleep|phone|lazy)$/, WAVES = /^(meditate|eat|book|tv|write|camp|sleep|phone|lazy|desk|nerd|cook|build|photo|workout)$/;
    stage.setAttribute('role', 'img');
    for (var i = 0; i < BIRDS; i++) {
      birds.push({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, dot: null, job: 'away', wait: 0, id: i, a: 1 });
      stars.push({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, dot: null, job: 'away', wait: 0, id: i, a: 0 });
    }

    /* ---- where things are ---- */
    function measure() {
      W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return false;
      if (opt.act) {
        /* the other pages: only the ground, at the foot of the page, and he's busy on it */
        var s0 = small.matches, bare = opt.bare, w0 = bare ? W : Math.min(W, s0 ? 460 : 620);
        C = s0 ? 2 : 3; G = { C: C, s: s0, top: 0, h: H, left: W - w0, w: w0, bh: s0 ? 330 : 470, bottom: H, gy: H - (bare ? 3 : s0 ? 14 : 20), px: s0 ? 3 : bare ? 3 : 4, sp: 9, ty: 0, unit: 2, hi: 0, cols: Math.ceil(W / C) + 1 };
        G.cx = G.left + w0 / 2; G.mx = bare ? W * 0.44 : G.left + w0 * (s0 ? 0.5 : 0.53); G.spUp = 9; G.tyUp = 0; hills();
        if (bare) G.near = G.near.map(function () { return G.gy; });
        var r1 = G.r = Math.min(window.devicePixelRatio || 1, 2); L.live.c.width = Math.round(W * r1); L.live.c.height = Math.round(H * r1); size(L.live.c, W, H);
        return true;
      }
      var s = small.matches, m = mid.getBoundingClientRect(), p = pane.getBoundingClientRect(), b = stage.getBoundingClientRect();
      C = G.C = s ? 2 : 4;
      var top = m.top - b.top, h = m.height, bottom = s ? top + parseFloat(getComputedStyle(pane).marginTop) : top + h;
      var left = s ? 0 : p.right - b.left, bh = Math.min(bottom - top, 860);
      G = { C: C, s: s, top: top, h: h, left: left, w: W - left, bh: bh, bottom: bottom };
      G.cx = left + G.w / 2;
      G.gy = s ? bottom - 24 : top + bh * 0.83;
      G.mx = s ? W * 0.5 : left + G.w * 0.47;
      G.px = s ? 3 : clamp(Math.round(bh / 165), 3, 6);                            /* one block of the monk */
      G.sp = Math.min(G.w * (s ? 0.7 : 0.72) / 25, bh * (s ? 0.05 : 0.026), 19);   /* one block of the time */
      G.ty = top + bh * (s ? 0.365 : 0.4);
      G.spUp = Math.min(W * 0.62 / 25, h * 0.05); G.tyUp = top + h * 0.43;
      G.unit = clamp(G.sp * 0.155, 1.5, 2.8);                                             /* one block of a bird */
      G.hi = 60;                                                                   /* sky kept above the top for looking up */
      G.cols = Math.ceil(W / C) + 1;
      hills();
      var r = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(7e6 / (W * H)));
      G.r = r; L.live.c.width = Math.round(W * r); L.live.c.height = Math.round(H * r);
      size(L.live.c, W, H);
      return true;
    }
    function size(c, w, h) { c.style.width = w + 'px'; c.style.height = h + 'px'; }
    function hills() {
      var u = Math.min(G.bh, 700), n = G.cols, a = G.s ? 1.25 : 1, f, i, x, d;
      var ridge = function (lift, swing, wide, seed) {
        var out = new Float32Array(n);
        for (i = 0; i < n; i++) { x = (i * C - G.mx) / (wide * (G.s ? 0.55 : 1)); out[i] = (G.gy - u * lift * a - u * swing * a * (0.72 * bump(x, seed) + 0.28 * bump(x * 2.7 + 9, seed + 50))); }
        return out;
      };
      var at = function (q) { return G.left + G.w * q; }, hill = function (c, wide, x) { x = (x - c) / wide; return Math.exp(-x * x); };
      G.u = u; G.at = at; G.wl = Math.round((G.gy - u * (G.s ? 0.12 : 0.125)) / C) * C;
      if (place === 'bay') {
        /* far hills, the water, and a headland at each end of the bridge */
        G.far = ridge(0.19, 0.03, 260, 11); G.h2 = null; G.h3 = ridge(0.035, 0.014, 150, 73);
        for (i = 0; i < n; i++) {
          x = i * C; G.far[i] = Math.min(G.far[i] + u * 0.06 * hill(at(0.66), G.w * 0.22, x) * 2.2, G.wl);
          G.h3[i] -= u * (G.s ? 0.07 : 0.075) * hill(at(G.s ? 1.02 : 0.99), G.w * 0.16, x) + u * 0.165 * hill(G.left - 350, 240, x) * (G.s ? 0 : 1);
        }
        G.hx = Math.round(at(G.s ? 0.92 : 0.9) / C) - 6;
      } else if (place === 'both') {
        /* the fort's hill on one side of the water, the Buddha's lake on the other */
        G.far = ridge(0.165, 0.022, 250, 11); G.h2 = null; G.h3 = ridge(0.03, 0.012, 150, 73);
        for (i = 0; i < n; i++) {
          x = i * C; G.far[i] = Math.min(G.far[i], G.wl) - (G.s ? 0 : u * 0.055 * hill(W * 0.06, W * 0.09, x) + u * 0.03 * hill(W * 0.29, W * 0.1, x)) - u * 0.105 * hill(at(G.s ? 0.13 : 0.12), G.w * 0.15, x) - u * 0.05 * hill(at(-0.8), G.w * 0.3, x);
          G.h3[i] -= u * (G.s ? 0.12 : 0.145) * hill(at(-0.05), G.w * 0.13, x);
        }
        G.hx = Math.round(at(G.s ? 0.69 : 0.67) / C) - 6;
      } else {
        /* the fort's hill, the old city's ground, rocks in front */
        G.far = ridge(0.13, 0.03, 240, 211); G.h2 = ridge(0.085, 0.012, 200, 231); G.h3 = ridge(0.045, 0.012, 190, 273);
        for (i = 0; i < n; i++) { x = i * C; G.far[i] -= u * 0.115 * hill(at(0.2), G.w * 0.17, x) + u * 0.12 * hill(G.left - 420, 180, x) * (G.s ? 0 : 1); }
        G.hx = Math.round(at(G.s ? 0.13 : 0.14) / C) - 6;
      }
      /* the windmills of the Altamont Pass, along the far hills: where, how tall, how long a blade (in blocks) */
      G.mills = place !== 'both' ? [] : (G.s ? [[0.035, 0.17], [0.228, 0.085]] : [[0.028, 0.15], [0.08, 0.19], [0.14, 0.14], [0.196, 0.062], [0.236, 0.05], [0.29, 0.058], [0.335, 0.045], [0.39, 0.052]]).map(function (q, i) {
        var x = Math.round(q[0] * W / C), tall = Math.round(u * q[1] / C); return { x: x, y: Math.round(G.far[clamp(x, 0, n - 1)] / C) * C, tall: tall, r: Math.max(5, Math.round(tall * 0.62)), id: i };
      }).filter(function (q) { return G.s || q.x * C < G.left - 40; });
      if (place === 'both' && !G.s) { x = Math.round(at(0.035) / C); G.mills.push({ x: x, y: Math.round(G.far[clamp(x, 0, n - 1)] / C) * C, tall: Math.round(u * 0.075 / C), r: Math.round(u * 0.045 / C), id: 9 }); }
      f = G.near = ridge(-0.075, 0.018, 230, 97);
      for (i = 0; i < n; i++) { d = (i * C - G.mx) / (G.s ? 120 : 190); d = Math.exp(-d * d); f[i] = mix(f[i], G.gy, d); if (Math.abs(i * C - G.mx) < G.px * 8) f[i] = G.gy; }
      G.y0 = G.y3 = Math.floor((G.gy - u * (G.s ? 0.62 : 0.42)) / C) * C;
      G.yn = Math.floor(G.gy / C) * C - 14 * C;
      /* the house stands on level ground */
      G.hy = 0; for (i = 0; i < 13; i++) G.hy = Math.max(G.hy, G.h3[clamp(G.hx + i, 0, n - 1)]);
      for (i = -2; i < 15; i++) { x = clamp(G.hx + i, 0, n - 1); G.h3[x] = Math.min(G.h3[x], G.hy); if (i >= 0 && i < 13) G.h3[x] = G.hy; }
    }

    /* ---- the slow layers ---- */
    function grid(l, rows, y, paint) {
      var c = l.c; if (c.width !== G.cols || c.height !== rows) { c.width = G.cols; c.height = rows; size(c, G.cols * C, rows * C); }
      var im = l.x.createImageData(G.cols, rows), b = new Uint32Array(im.data.buffer);
      paint(b, G.cols, rows); l.x.putImageData(im, 0, 0); l.y = y;
    }
    function arc(f) { return [G.left + G.w * mix(G.s ? 0.08 : 0.07, G.s ? 0.92 : 0.93, f), mix(G.gy - G.bh * (G.s ? 0.02 : 0.05), G.top + G.bh * (G.s ? 0.1 : 0.1), Math.pow(Math.sin(Math.PI * clamp(f)), 0.42))]; }
    function paint(d, minute) {
      var q = sun_, keys = [[-1, 'night'], [q.rise - 80, 'night'], [q.rise + 4, 'dawn'], [q.rise + 100, 'day'], [q.set - 115, 'day'], [q.set - 4, 'dusk'], [q.set + 72, 'night'], [1441, 'night']];
      var a = light(keys, LOOK.light, minute), b = light(keys, LOOK.dark, minute);
      K = {}; NAMES.forEach(function (n) { K[n] = blend(a[n], b[n], tm); });
      var gr = GROUND[place], dayness = clamp(Math.min(minute - q.rise - 5, q.set - 5 - minute) / 100), doy = (d - new Date(d.getFullYear(), 0, 1)) / 864e5;
      dayness = 0.05 + 0.95 * ease(dayness);
      /* California's hills: green after the winter rain, gold by summer */
      var gold = ease(0.5 - 0.72 * Math.cos(2 * Math.PI * (doy - 55) / 365));
      HUES.forEach(function (n, i) {
        var c = blend(hex(gr.light[i]), hex(gr.dark[i]), tm); if (gr.green) c = blend(blend(hex(gr.green.light[i]), hex(gr.green.dark[i]), tm), c, gold);
        K[n] = blend(K[n], c, dayness);
      });
      /* a gray day takes the color down a little and leaves the light alone */
      var gray = { some: 0.08, clouds: 0.6, drizzle: 0.66, rain: 0.78, storm: 0.86, fog: 0.55, snow: 0.5 }[wx] || 0;
      if (gray) NAMES.slice(0, 7).forEach(function (n, i) { var c = K[n], l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; K[n] = blend(c, [l * 0.95, l * 0.99, Math.min(255, l * 1.07)], gray * (i > 2 ? 0.6 : 1)); });
      /* and a sunny one is bluer, with a yellower sun */
      var sunny = wx === 'clear' ? dayness : 0, gold2 = [255, 206, 74];
      if (sunny) { K.top = blend(K.top, tm > 0.5 ? [22, 72, 140] : [92, 170, 246], sunny * 0.5); K.mid = blend(K.mid, tm > 0.5 ? [44, 116, 184] : [164, 212, 252], sunny * 0.4); K.glow = blend(K.glow, [255, 222, 128], sunny * 0.5); }
      night = minute < 720 ? 1 - ease((minute - q.rise + 55) / 45) : ease((minute - q.set - 8) / 45);

      var day = minute >= q.rise - 25 && minute <= q.set + 25, f, body;
      if (day) f = (minute - q.rise) / (q.set - q.rise); else { var n0 = q.set, long = 1440 - q.set + q.rise; f = ((minute - n0 + 1440) % 1440) / long; }
      body = arc(f); if (day && (f < 0 || f > 1)) body[1] += (f < 0 ? -f : f - 1) * (q.set - q.rise) * 1.6;
      if (!day) body[1] += Math.max(0, 1 - Math.min(f, 1 - f) * 16) * 40;

      sol = day && f > 0 && f < 1 ? body : null;
      if (opt.bare) return;
      /* sky: bands of color, mixed block by block the way old screens did it */
      var hor = G.gy - Math.min(G.bh, 700) * 0.1, rows = Math.ceil((hor + G.hi + 60) / C), from = -G.hi;
      if (!opt.act) grid(L.sky, rows, from, function (buf, w, h) {
        var steps = 26, ramp = [], i, x, y, v, base, k;
        for (i = 0; i <= steps; i++) { v = i / steps; ramp.push(v < 0.55 ? blend(K.top, K.mid, v / 0.55) : blend(K.mid, K.low, (v - 0.55) / 0.45)); }
        var flat = ramp.map(function (c) { return u32(c); });
        for (y = 0; y < h; y++) {
          v = clamp((y * C + from - G.top * 0.4) / (hor - G.top * 0.4)); v = Math.pow(v, 1.15) * steps; base = Math.floor(v); k = v - base;
          for (x = 0; x < w; x++) buf[y * w + x] = flat[Math.min(steps, base + (k > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0))];
        }
        var dab = function (x, y, c, a) {
          if (x < 0 || y < 0 || x >= w || y >= h) return; var o = y * w + x, p = buf[o];
          buf[o] = a >= 1 ? u32(c) : u32([mix(p & 255, c[0], a), mix(p >> 8 & 255, c[1], a), mix(p >> 16 & 255, c[2], a)]);
        };
        /* stars, thicker along one slanted band */
        if (night > 0) for (i = 0; i < w * h / 210; i++) {
          x = rnd(i + 5) * w; y = rnd(i + 905) * h; var band = Math.abs(y - h * 0.62 + (x - w * 0.5) * 0.42) / 26, r = rnd(i + 77);
          if (Math.abs(x * C - G.cx) < G.sp * 14 && Math.abs(y * C + from - G.ty) < G.sp * 5) continue;
          if (r < 0.24 + 0.6 * Math.exp(-band * band)) dab(x | 0, y | 0, blend(K.star, tm > 0.5 ? [205, 214, 244] : K.star, r * 2 % 1), night * Math.max(0, 1 - gray * 1.2) * mix(0.16, 0.75, Math.pow(rnd(i + 33), 3)) * clamp(1.25 - y / h));
        }
        /* the halo, then the sun or the moon */
        var bx = body[0] / C, by = (body[1] - from) / C, R = (G.s ? 7.5 : 8.5), far = R * (day ? 5.5 : 3.6), warm = day ? 0.62 : 0.3;
        for (y = Math.floor(by - far); y < by + far; y++) for (x = Math.floor(bx - far); x < bx + far; x++) {
          var dd = Math.hypot(x - bx, y - by), g = clamp(1 - (dd - R) / (far - R)); if (dd > far) continue;
          g = Math.floor(g * g * 7 + BAYER[(y & 3) * 4 + (x & 3)]) / 7; if (g > 0) dab(x, y, K.glow, g * warm * (1 - gray));
        }
        var age = moonAge(d), face = day ? blend(blend(K.glow, [255, 255, 255], 0.35), gold2, sunny * 0.55) : tm > 0.5 ? [246, 240, 218] : [255, 255, 255], shade = blend(K.top, K.mid, 0.6), lit = Math.cos(2 * Math.PI * age);
        for (y = -9; y <= 9; y++) for (x = -9; x <= 9; x++) {
          if (Math.hypot(x, y) > R) continue; v = 1;
          if (!day) { var edge = Math.sqrt(Math.max(0, R * R - y * y)), side = age < 0.5 ? x : -x; v = side > edge * lit - 0.01 ? 1 : 0; if (v && rnd(x * 7 + y * 31 + 400) > 0.84) v = 0.86; }
          dab(Math.round(bx) + x, Math.round(by) + y, blend(shade, face, v ? v : 0.16), 1 - gray * 0.95);
        }
      });

      if (!opt.act) clouds();
      var rim = blend(K.glow, K.low, 0.4), end = H + H * 0.34;
      var fill = function (buf, w, h, y0, ridge, c, edge, next) {
        var top = u32(blend(c, rim, edge)), one = u32(c), two = u32(blend(c, next || c, 0.45)), white = wx === 'snow' ? u32(blend(blend(c, [255, 255, 255], tm > 0.5 ? 0.62 : 0.86), K.mid, 0.12 + 0.3 * night)) : 0;
        for (var x = 0; x < w; x++) {
          var t = Math.round((ridge[x] - y0) / C);
          for (var y = Math.max(0, t); y < h; y++) buf[y * w + x] = white && (y - t) / 9 < BAYER[(y & 3) * 4 + (x & 3)] ? white : y === t ? top : (y - t) / 26 > BAYER[(y & 3) * 4 + (x & 3)] ? two : one;
        }
      };
      var block = function (buf, w, h, x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = c; };
      var pine = function (buf, w, h, x, y, tall, c, lit) {
        for (var i = 0; i < tall; i++) { var r = Math.min(Math.ceil(tall / 3), Math.floor((i % 3) * 0.7 + i * 0.36 + 0.2)); for (var j = -r; j <= r; j++) block(buf, w, h, x + j, y - tall + i, j === -r && lit ? lit : c); }
        block(buf, w, h, x, y, c);
      };
      var yellow = tm > 0.5 ? [249, 226, 175] : [255, 226, 140];
      /* a thing's own color in this light */
      var tone = function (c, k) { return blend(typeof c === 'string' ? hex(c) : c, blend(K.h3, K.h2, 0.5), clamp((k || 0) + mix(tm > 0.5 ? 0.42 : 0.1, tm > 0.5 ? 0.7 : 0.5, night))); };
      var box = function (buf, w, h, x, y, bw, bh, c) { for (var j = 0; j < bh; j++) for (var i = 0; i < bw; i++) block(buf, w, h, Math.round(x) + i, Math.round(y) + j, c); };
      var oak = function (buf, w, h, x, y, r, c, lit) {
        for (var j = -r; j <= r * 0.7; j++) for (var i = -r - 1; i <= r + 1; i++) if (i * i / ((r + 1.3) * (r + 1.3)) + j * j / (r * r) <= 1 + rnd(i * 5 + j * 11 + x) * 0.18) block(buf, w, h, x + i, y - r - 1 + j, j < -r * 0.35 && i < r * 0.4 ? lit : c);
        box(buf, w, h, x, y - 2, 1, 3, c);
      };
      var palm = function (buf, w, h, x, y, tall, c) {
        for (var i = 0; i < tall; i++) block(buf, w, h, x + Math.round(Math.sin(i / tall * 1.6) * 1.2), y - i, c);
        var tx = x + 1, ty = y - tall;
        [[-4, 1], [-3, -1], [-2, -2], [0, -3], [2, -2], [3, -1], [4, 1], [-3, 2], [3, 2]].forEach(function (e) { var n = Math.max(Math.abs(e[0]), Math.abs(e[1])); for (var k = 0; k <= n; k++) { block(buf, w, h, tx + Math.round(e[0] * k / n), ty + Math.round(e[1] * k / n), c); } });
        box(buf, w, h, tx - 1, ty - 1, 3, 2, c);
      };
      var rock = function (buf, w, h, x, y, rx, ry, c, lit) { for (var j = -ry; j <= ry; j++) for (var i = -rx; i <= rx; i++) if (Math.pow(Math.abs(i / (rx + 0.4)), 2.6) + Math.pow(Math.abs(j / (ry + 0.4)), 2.6) <= 1) block(buf, w, h, x + i, y - ry + j, j < -ry * 0.25 + i * 0.12 ? lit : c); };
      var home = function (buf, w, h) {
        var glass = blend(blend(K.low, K.h3, 0.35), yellow, night), col = { r: K.near, w: blend(K.h3, K.low, tm > 0.5 ? 0.26 : 0.5), l: glass, d: K.near, m: blend(K.near, K.low, 0.22), g: tm > 0.5 ? [166, 227, 161] : [44, 116, 32] };
        if (place !== 'hyderabad' && !night) col.r = blend(K.near, hex('7a4a3a'), 0.5);
        HOUSE.forEach(function (row, y) { row.split('').forEach(function (ch, x) { if (col[ch]) block(buf, w, h, G.hx + x, Math.round((G.hy - G.y3) / C) - HOUSE.length + y, u32(col[ch])); }); });
      };
      var c = function (px) { return Math.round((px - G.y0) / C); }, cx = function (q) { return Math.round(G.at(q) / C); };

      var wl = c(G.wl), water = blend(blend(K.mid, K.far, 0.45), K.near, tm > 0.5 ? 0.25 : 0.06);
      /* San Francisco across the water */
      function skyline(buf, w, h, q0, many) {
        var z = G.s ? 1.45 : 1;
          var town = blend(blend(K.far, blend(K.near, hex('5a6c96'), tm > 0.5 ? 0.45 : 0.9), 0.5), blend(K.h3, K.near, 0.4), night * 0.85), deep = u32(blend(town, K.near, 0.3)), cc = u32(town), x0 = cx(q0), i, x = x0;
          for (i = 0; i < many; i++) { var bw = 2 + Math.floor(rnd(i + 300) * 3), tall = Math.round((5 + rnd(i + 320) * 9 * (1 - Math.abs(i - many / 2) / (many * 0.65))) * z); box(buf, w, h, x, wl - tall, bw, tall, i % 2 ? cc : deep); x += bw + (rnd(i + 340) > 0.7 ? 1 : 0); }
          var wide = x - x0, py = x0 + Math.round(wide * 0.36), pt = Math.round(21 * z);
          for (i = 0; i < pt; i++) { var r = Math.floor(i / (5.6)); box(buf, w, h, py - r, wl - pt + i, r * 2 + 1, 1, deep); }
          var sx = x0 + Math.round(wide * 0.62), st = Math.round(20 * z); box(buf, w, h, sx, wl - st + 2, 4, st - 2, cc); box(buf, w, h, sx + 1, wl - st, 2, 2, cc);
          if (night > 0) for (i = 0; i < 46; i++) { var lx = x0 + Math.floor(rnd(i + 360) * wide), ly = wl - 1 - Math.floor(rnd(i + 380) * 10 * z); var o = ly * w + lx; if (buf[o] === cc || buf[o] === deep) buf[o] = u32(blend(town, yellow, night * (0.45 + rnd(i) * 0.5))); }
      }
      function bay(buf, w, h) {
          var x, y, i, sea = water, glint = u32(blend(sea, K.low, 0.55)), foam = u32(blend(sea, K.low, 0.22)), shore = Math.round(G.u * 0.2 / C);
          for (y = wl; y < h; y++) for (x = 0; x < w; x++) buf[y * w + x] = u32(blend(sea, K.h2, clamp((y - wl) / shore) * 0.2));
          for (i = 0; i < w * 0.55; i++) { y = wl + 1 + Math.floor(Math.pow(rnd(i + 400), 1.4) * shore); x = Math.floor(rnd(i + 420) * w + minute * 0.05) % w; box(buf, w, h, x, y, 2 + Math.floor(rnd(i + 440) * 5), 1, rnd(i + 460) > 0.72 ? glint : foam); }
      }
      /* the Golden Gate: towers at q1 and q2, the road from d1 to d2 */
      function bridge(buf, w, h, q1, q2, d1, d2) {
          var red = tone(tm > 0.5 ? 'd9603f' : 'c8472b', -0.12), R1 = u32(red), R2 = u32(blend(red, K.near, 0.3)), thin = u32(blend(red, K.far, 0.45)), lamp = u32(blend(red, yellow, 0.9));
          var x, y, i, sea = water, t1 = cx(q1), t2 = cx(q2), deck = wl - Math.round(G.u * (G.s ? 0.05 : 0.036) / C), top = deck - Math.round(G.u * (G.s ? 0.215 : 0.155) / C), span = t2 - t1, th = G.s ? 5 : 4;
          var cable = function (x) { var k; if (x >= t1 && x <= t2) { k = (x - (t1 + t2) / 2) / (span / 2); return mix(deck - 3, top + 1, k * k); } k = (x < t1 ? t1 - x : x - t2) / (span * 0.62); return k > 1 || x < d1 || x > d2 ? null : mix(top + 1, deck - 1, 1 - (1 - k) * (1 - k)); };
          for (x = 0; x < w; x++) { y = cable(x); if (y === null) continue; y = Math.round(y); if ((x - t1) % 4 === 0) for (i = y + 1; i < deck; i++) block(buf, w, h, x, i, thin); }
          for (x = 0; x < w; x++) { y = cable(x); if (y === null) continue; var y2 = cable(x + 1), a = Math.round(y), b = y2 === null ? a : Math.round(y2); for (i = Math.min(a, b); i <= Math.max(a, b); i++) block(buf, w, h, x, i, night > 0.4 && (x - t1) % 4 === 0 && i === a ? lamp : R1); }
          box(buf, w, h, d1, deck, d2 - d1, 1, R1); box(buf, w, h, d1, deck + 1, d2 - d1, 1, R2);
          for (x = d1; x < d2; x += 2) block(buf, w, h, x, deck + 2, R2);
          if (night > 0.4) for (x = d1 + 2; x < d2; x += 6) block(buf, w, h, x, deck - 1, lamp);
          [t1, t2].forEach(function (t) {
            var hgt = wl + 2 - top; box(buf, w, h, t - th + 1, top, 2, hgt, R1); box(buf, w, h, t + th - 2, top, 2, hgt, R2);
            for (i = 0; i < 4; i++) box(buf, w, h, t - th + 1, top + 1 + Math.round(i * (deck - top) / 4), th * 2 - 1, i ? 1 : 2, R1);
            box(buf, w, h, t - th, wl + 1, th * 2 + 1, 2, u32(blend(red, sea, 0.6)));
            for (i = 0; i < 9; i++) if (i % 2) box(buf, w, h, t - 2 + Math.round(rnd(i + t) * 2), wl + 4 + i, 3, 1, u32(blend(sea, red, 0.32)));
          });
      }
      /* the fog comes in for the morning and the evening */
      function fog(buf, w, h) {
          var x, y, hr = minute / 60, thick = clamp(Math.max(1 - Math.abs(hr - 7) / 4.5, 1 - Math.abs(hr - 19.5) / 3.5, night * 0.42, { drizzle: 0.5, rain: 0.6, storm: 0.6, snow: 0.45 }[wx] || 0)) + (wx === 'fog' ? 1.5 : 0), fogC = blend(K.low, [255, 255, 255], tm > 0.5 ? 0.06 : 0.45), fogH = (G.s ? 9 : 8) * Math.min(thick, 2.1);
          if (tm > 0.5) fogC = blend(fogC, K.h2, 0.35);
          if (thick > 0.05) for (x = 0; x < w; x++) {
            var m = (bump(x / 26 + minute * 0.02, 500) * 0.6 + bump(x / 9 + minute * 0.03, 520) * 0.28 + 0.5) * fogH, mid2 = wl - 1 + bump(x / 40, 540) * 2;
            for (y = Math.floor(mid2 - m); y < mid2 + m * 0.7; y++) { var dens = 1 - Math.abs(y - mid2) / (m + 0.5); if (y >= 0 && y < h && x >= 0 && dens * 1.5 > BAYER[(y & 3) * 4 + (x & 3)]) { var oo = y * w + x, pp = buf[oo], back = pp ? [pp & 255, pp >> 8 & 255, pp >> 16 & 255] : null; buf[oo] = back ? u32(blend(back, fogC, 0.82)) : u32(fogC, 210); } }
          }
      }
      function oaks(buf, w, h, keep) {
          for (var i = 0; i < w / (G.s ? 26 : 13); i++) { var x = Math.floor((i + rnd(i + 720)) * (G.s ? 26 : 13)); if (x >= w || (x > G.hx - 7 && x < G.hx + 18) || rnd(i + 735) > (G.s ? 0.6 : 0.72) || (keep && x * C > G.at(keep[0]) && x * C < G.at(keep[1]))) continue; oak(buf, w, h, x, c(G.h3[x]) + 1, 2 + Math.floor(rnd(i + 745) * 2.4), u32(blend(blend(K.h3, hex('2f5136'), tm > 0.5 ? 0.35 : 0.62), K.near, 0.35)), u32(blend(K.h3, hex('4f7a4a'), tm > 0.5 ? 0.3 : 0.6))); }
      }
      /* Golconda: walls in steps up the hill, the pavilion on top */
      function fort(buf, w, h, q0) {
        var z = G.s ? 1.4 : 1;
          var i, x, y, wall = blend(blend(K.far, K.h2, 0.72), blend(K.h3, K.near, 0.4), night * 0.7), W1 = u32(blend(wall, K.near, 0.1)), W2 = u32(blend(wall, K.near, 0.3)), f0 = cx(q0);
          /* Golconda: walls in steps up the hill, the pavilion on top */
          var step = function (a0, a1, up, tall) { for (x = f0 + a0; x <= f0 + a1; x++) { if (x < 0 || x >= w) continue; y = c(G.far[clamp(x, 0, w - 1)]) + up; box(buf, w, h, x, y - tall, 1, tall + 1, W1); if ((x - f0 + 60) % 3 < 2) block(buf, w, h, x, y - tall - 1, W1); if ((x - f0 + 60) % 9 === 0) box(buf, w, h, x - 1, y - tall - 2, 3, tall + 2, W2); } };
          var zz = function (v) { return Math.round(v * z); };
          step(zz(-27), zz(19), 8, 2); step(zz(-17), zz(-4), 4, 1); step(zz(3), zz(12), 4, 1);
          for (i = 0; i < 9; i++) { x = f0 + zz(-22 + i * 4.6); y = c(G.far[clamp(x, 0, w - 1)]) + 2 + Math.round(rnd(i + 230) * 6); box(buf, w, h, x, y, 2 + (i % 3), 1 + (i % 2), i % 2 ? W1 : W2); }
          y = c(G.far[clamp(f0, 0, w - 1)]) + 1; box(buf, w, h, f0 - 3, y - 5, 10, 6, W2); box(buf, w, h, f0 - 7, y - 2, 4, 3, W1); box(buf, w, h, f0 + 1, y - 8, 5, 3, W2); block(buf, w, h, f0 + 1, y - 9, W2); block(buf, w, h, f0 + 3, y - 9, W2); block(buf, w, h, f0 + 5, y - 9, W2);
          [-2, 1, 4].forEach(function (e) { box(buf, w, h, f0 + e, y - 3, 2, 3, night > 0 ? u32(blend(wall, yellow, night * 0.8)) : W1); });
      }
      /* Hyderabad's new city, far off */
      function towers(buf, w, h, q0) {
        var z = G.s ? 1.4 : 1;
          var i, wall = blend(blend(K.far, K.h2, 0.72), blend(K.h3, K.near, 0.4), night * 0.7), W1 = u32(blend(wall, K.near, 0.1)), nx = cx(q0); [[0, 5, 9], [6, 4, 12], [11, 6, 7], [18, 4, 10], [23, 5, 6]].forEach(function (b, i) { var bt = Math.round(b[2] * z * 0.8), yy = c(G.far[clamp(nx + b[0], 0, w - 1)]) + 2; box(buf, w, h, nx + b[0], yy - bt, b[1], bt + 2, i % 2 ? W1 : u32(wall)); if (night > 0) for (var k = 0; k < 5; k++) block(buf, w, h, nx + b[0] + 1 + Math.floor(rnd(i * 9 + k) * (b[1] - 2)), yy - 1 - Math.floor(rnd(i * 7 + k + 50) * (bt - 2)), u32(blend(wall, yellow, night * 0.7))); });
      }
      /* flat roofs and small domes */
      function roofs(buf, w, h) {
          var roof = [u32(blend(K.h2, K.low, 0.2)), u32(blend(K.h2, K.h3, 0.5)), u32(blend(K.h2, K.near, 0.2))];
          var x = 0, i = 0; while (x < w) { var bw = 4 + Math.floor(rnd(i + 260) * 6), tl = 2 + Math.floor(rnd(i + 270) * (G.s ? 4 : 5)), yy = c(G.h2[Math.min(w - 1, x)]) + 2; if (rnd(i + 280) > (G.s ? 0.45 : 0.25)) { box(buf, w, h, x, yy - tl, bw, tl + 1, roof[i % 3]); if (rnd(i + 290) > 0.72) { box(buf, w, h, x + 1, yy - tl - 2, 3, 2, roof[i % 3]); block(buf, w, h, x + 2, yy - tl - 3, roof[i % 3]); } if (night > 0 && rnd(i + 295) > 0.4) block(buf, w, h, x + 2, yy - tl + 1, u32(blend(K.h2, yellow, night * 0.85))); } x += bw + 1; i++; }
      }
      /* Charminar: four towers around four arches */
      function charminar(buf, w, h, q0) {
          var stone = tone('e2c492', -0.06), warm = blend(stone, tm > 0.5 ? [255, 206, 128] : [255, 214, 140], night * 0.5), S1 = u32(warm), S2 = u32(blend(warm, K.near, 0.2)), S3 = u32(blend(warm, K.near, 0.36)), SL = u32(blend(warm, [255, 255, 255], tm > 0.5 ? 0.12 : 0.35)), hole = u32(blend(blend(warm, K.near, 0.68), yellow, night * 0.55));
          var x, y, i, j, ox = cx(q0) - 17, base = c(G.h3[clamp(ox + 17, 0, w - 1)]) + 2, oy = base - 42, B = function (x, y, bw, bh, q) { box(buf, w, h, ox + x, oy + y, bw, bh, q); };
          var tower = function (x, tw, top, a, b) {
            var m = x + (tw - 1) / 2; B(Math.floor(m), top, 1 + (tw % 2 ? 0 : 1), 2, b); B(x, top + 2, tw, 1, a); B(x - (tw > 3 ? 1 : 0), top + 3, tw + (tw > 3 ? 2 : 0), 2, a); B(x, top + 5, tw, 42 - top - 5, a); B(x + tw - 1, top + 5, 1, 42 - top - 5, b);
            [8, 14, 20].forEach(function (g) { if (g > top + 5) { B(x - 1, g, tw + 2, 1, SL); B(x - 1, g + 1, tw + 2, 1, b); } }); B(x + 1, 11, 1, 2, hole); B(x + 1, 17, 1, 2, hole);
          };
          tower(9, 2, 4, S3, S3); tower(24, 2, 4, S3, S3);
          B(4, 20, 27, 22, S1);
          for (i = 4; i < 31; i += 2) B(i, 18, 1, 2, S1);                               /* the parapet */
          B(4, 20, 27, 1, SL); for (i = 6; i < 29; i += 3) B(i, 22, 2, 2, hole); B(4, 25, 27, 1, S2);
          for (y = 0; y < 14; y++) { j = y < 6 ? Math.round(Math.sqrt(1 - Math.pow((6 - y) / 6.6, 2)) * 5.6 - 0.6) : 5; B(17 - j, 28 + y, j * 2 + 1, 1, hole); }
          for (y = 0; y < 15; y++) { j = y < 7 ? Math.round(Math.sqrt(1 - Math.pow((7 - y) / 7.6, 2)) * 7 - 0.4) : 7; block(buf, w, h, ox + 17 - j, oy + 27 + y, S2); block(buf, w, h, ox + 17 + j, oy + 27 + y, S2); }
          tower(1, 4, 0, S1, S2); tower(30, 4, 0, S1, S2);
      }
      /* Hussain Sagar: the white Secretariat on the far shore */
      function shore(buf, w, h, q0, q1) {
        var i, x, y, white = blend(blend(K.low, [255, 255, 255], tm > 0.5 ? 0.1 : 0.55), K.far, mix(tm > 0.5 ? 0.42 : 0.2, 0.72, night)), W1 = u32(white), W2 = u32(blend(white, K.h2, 0.24)), W3 = u32(blend(white, K.h2, 0.5)), lit = u32(blend(white, yellow, 0.75)), m = cx(q1);
        var B = function (x, y, bw, bh, q) { box(buf, w, h, m + x, wl - y, bw, bh, q); };
        var dome = function (x, y) { B(x, y, 5, 1, W2); B(x, y + 1, 5, 1, W1); B(x, y + 2, 5, 1, W1); B(x + 1, y + 3, 3, 1, W1); B(x + 2, y + 5, 1, 2, W2); };
        /* the point where the bridge comes down */
        var a = cx(q0), rx = Math.round((m - 27 - a) * 0.62) + 6, tall = Math.round(G.u * (G.s ? 0.06 : 0.045) / C), hillC = blend(blend(K.far, K.h3, 0.62), K.near, 0.1), H1 = u32(hillC), H2 = u32(blend(hillC, K.near, 0.24));
        B(-31, 9, 62, 9, W1); B(-31, 9, 62, 1, W2); B(-31, 1, 62, 1, W3);
        for (i = -30; i < 31; i += 3) { B(i, 7, 1, 2, night > 0.3 && rnd(i + 90) > 0.35 ? lit : W3); B(i, 4, 1, 2, night > 0.3 && rnd(i + 190) > 0.45 ? lit : W3); }
        [-30, -20, 15, 25].forEach(function (x) { B(x, 11, 5, 11, W1); B(x + 4, 11, 1, 10, W2); dome(x, 12); });
        B(-8, 16, 16, 16, W1); B(7, 16, 1, 15, W2); dome(-8, 17); dome(3, 17);
        B(-5, 23, 10, 23, W1); B(4, 23, 1, 22, W2); B(-3, 20, 1, 9, W3); B(-1, 20, 1, 9, W3); B(1, 20, 1, 9, W3); B(-5, 23, 10, 1, W2); dome(-3, 24);
        for (x = a - rx; x <= a + rx; x++) { i = (x - a) / rx; i = Math.round(tall * Math.pow(Math.max(0, 1 - i * i), 0.6) + bump(x / 4, 610) * 0.8); for (y = 0; y < i + 1; y++) block(buf, w, h, x, wl - y + 1, i - y < 2 && rnd(x * 3 + y) > 0.3 ? H2 : H1); }
      }
      /* the Buddha of Tank Bund, on his rock in the lake; at night the lamps come on */
      function buddha(buf, w, h, q0) {
        var on = night * (tm > 0.5 ? 0.86 : 0.7), dark = blend(K.near, hex('2b2a38'), 0.75), white = [255, 252, 240], four = function (g, glow, up) { g = blend(g, glow, on); return { l: u32(blend(g, white, up)), m: u32(g), d: u32(blend(g, dark, 0.3)), k: u32(blend(g, dark, 0.56)) }; };
        var rough = blend(hex(tm > 0.5 ? '918e96' : '77747e'), blend(K.h3, K.h2, 0.5), tm > 0.5 ? 0.3 : 0.08), P = four(rough, hex('cfd08a'), 0.3), A = four(blend(rough, dark, 0.08), hex('e39a3a'), 0.28), Q = four(blend(rough, dark, 0.2), blend(rough, dark, 0.55), 0.14);
        var base = wl + (G.s ? 9 : 8), m = cx(q0), oy = base - 15 - BUDDHA.length, x, y, R = function (half, y, bh, q) { box(buf, w, h, m - half, base - y, half * 2 + 1, bh, q); };
        /* his shadow on the water, and the lamps in it */
        var dim = u32(blend(water, K.near, tm > 0.5 ? 0.3 : 0.2)), gold = u32(blend(water, hex('e39a3a'), 0.55 * on));
        for (y = 1; y < 7; y++) for (x = -21 + y; x <= 21 - y; x++) if ((y < 3 || rnd(x * 7 + y * 13) > 0.18 + y * 0.09) && (y + (x >> 2)) % 3) block(buf, w, h, m + x, base + y - 1, on > 0.2 && Math.abs(x) < 11 && y % 2 ? gold : dim);
        /* the island and its palms */
        R(21, 3, 3, Q.m); R(21, 3, 1, Q.l); R(21, 1, 1, Q.k); for (x = -20; x < 21; x += 2) block(buf, w, h, m + x, base - 2, Q.d);
        var leaf = u32(blend(blend(K.h3, hex('2f5136'), tm > 0.5 ? 0.35 : 0.62), K.near, 0.3));
        [[-19, 4], [-17, 3], [18, 4], [20, 3]].forEach(function (e) { box(buf, w, h, m + e[0], base - 3 - e[1], 1, e[1], leaf); box(buf, w, h, m + e[0] - 1, base - 3 - e[1], 3, 1, leaf); block(buf, w, h, m + e[0] - 2, base - 2 - e[1], leaf); block(buf, w, h, m + e[0] + 2, base - 2 - e[1], leaf); });
        /* the plinth, in steps */
        R(14, 10, 7, A.m); R(15, 4, 1, A.d); R(15, 10, 1, A.l); R(14, 9, 1, A.d);
        for (x = -12; x < 13; x += 4) { box(buf, w, h, m + x - 1, base - 8, 3, 3, A.l); box(buf, w, h, m + x, base - 7, 1, 2, A.d); }
        R(11, 12, 2, A.l); R(11, 11, 1, A.d); R(8, 14, 2, A.m); R(9, 13, 1, A.l); R(6, 15, 1, A.d); for (x = -7; x < 8; x += 2) block(buf, w, h, m + x, base - 14, A.d);
        BUDDHA.forEach(function (row, y) { row.split('').forEach(function (ch, x) { if (P[ch]) block(buf, w, h, m - 6 + x, oy + y, P[ch]); }); });
      }
      function palms(buf, w, h, list) {
          var leaf = u32(blend(blend(K.h3, hex('3c5a35'), tm > 0.5 ? 0.4 : 0.62), K.near, 0.3));
          list.forEach(function (q, i) { var x = cx(q); if (x > 2 && x < w - 2) palm(buf, w, h, x, c(G.h3[x]) + 1, (G.s ? 11 : 10) + (i % 3) * 2, leaf); });
      }
      /* granite, balanced the way the Deccan leaves it */
      function rocks(buf, w, h, list) {
          var g1 = u32(tone('a89a94', 0.05)), g2 = u32(tone('cbbdb2', 0));
          list.forEach(function (q) { var x = cx(q[0]); if (x > 0 && x < w) rock(buf, w, h, x, c(G.h3[x]) + 2, q[1], q[2], g1, g2); });
      }
      grid(L.far, Math.ceil((end - G.y0) / C), G.y0, function (buf, w, h) {
        fill(buf, w, h, G.y0, G.far, K.far, 0.3, K.h2);
        G.mills.forEach(function (q) { var y = c(q.y), m = u32(millC()), i; for (i = 0; i <= q.tall; i++) box(buf, w, h, q.x - (i < q.tall * 0.35 ? 1 : 0), y - i, i < q.tall * 0.35 ? 2 : 1, 1, m); box(buf, w, h, q.x - 1, y - q.tall - 1, 3, 1, m); });
        if (place === 'both') { fort(buf, w, h, G.s ? 0.13 : 0.12); skyline(buf, w, h, G.s ? 0.4 : 0.39, 11); }
        else if (place === 'bay') skyline(buf, w, h, G.s ? 0.55 : 0.56, 17);
        else { fort(buf, w, h, 0.2); towers(buf, w, h, G.s ? 0.4 : 0.42); fill(buf, w, h, G.y0, G.h2, K.h2, 0.16, K.h3); roofs(buf, w, h); }
      });
      grid(L.h3, Math.ceil((end - G.y3) / C), G.y3, function (buf, w, h) {
        var ground = function () { fill(buf, w, h, G.y3, G.h3, K.h3, 0.16, K.near); };
        if (place === 'both') {
          /* the bridge runs from Golconda's hill to the point; past it, the Buddha has the lake to himself */
          bay(buf, w, h); shore(buf, w, h, G.s ? 0.69 : 0.675, G.s ? 0.9 : 0.9); bridge(buf, w, h, G.s ? 0.29 : 0.28, G.s ? 0.55 : 0.53, cx(-0.02), cx(0.67)); fog(buf, w, h); buddha(buf, w, h, 0.855); ground();
          oaks(buf, w, h, [0.4, 1]); home(buf, w, h); rocks(buf, w, h, G.s ? [] : [[-0.5, 5, 3], [0.58, 4, 2]]);
        } else if (place === 'bay') {
          bay(buf, w, h); bridge(buf, w, h, G.s ? 0.17 : 0.2, G.s ? 0.79 : 0.76, 0, w); fog(buf, w, h); ground(); oaks(buf, w, h); home(buf, w, h);
        } else {
          charminar(buf, w, h, G.s ? 0.82 : 0.8); ground(); palms(buf, w, h, G.s ? [0.33, 0.62] : [-0.9, -0.62, -0.35, 0.03, 0.31, 0.37, 0.63, 0.97]); home(buf, w, h);
          rocks(buf, w, h, G.s ? [[0.94, 3, 2]] : [[-0.8, 5, 3], [-0.25, 4, 2], [0.56, 4, 2], [0.6, 3, 2]]);
        }
      });
      grid(L.near, Math.ceil((end - G.yn) / C), G.yn, function (buf, w, h) {
        fill(buf, w, h, G.yn, G.near, K.near, 0.16);
        var hue = [tm > 0.5 ? [203, 166, 247] : [122, 48, 208], tm > 0.5 ? [250, 179, 135] : [171, 66, 5], tm > 0.5 ? [148, 226, 213] : [13, 110, 117]], x, y, i;
        for (i = 0; i < w / (G.s ? 6 : 2.4); i++) {
          x = Math.floor(rnd(i + 800) * w); y = Math.round((G.near[x] - G.yn) / C);
          if (Math.abs(x * C - G.mx) < G.px * 9) continue;
          var t = 1 + Math.floor(rnd(i + 810) * 2.4); for (var j = 1; j <= t; j++) block(buf, w, h, x, y - j, u32(K.near));
          if (rnd(i + 830) > 0.86) block(buf, w, h, x, y - t - 1, u32(blend(K.near, hue[i % 3], mix(0.8, 0.35, night))));
        }
        if (place !== 'bay') {
          var k1 = u32(tone('8f827e', 0.12)), k2 = u32(tone('bdaea4', 0.04)), rk = function (q, dy, rx, ry) { x = Math.round(G.at(q) / C); if (x > -9 && x < w + 9) rock(buf, w, h, x, Math.round((G.near[clamp(x, 0, w - 1)] - G.yn) / C) + 2 - dy, rx, ry, k1, k2); };
          if (G.s) { rk(0.93, 0, 7, 4); rk(0.94, 8, 4, 3); }
          else { rk(0.9, 0, 9, 4); rk(0.965, 0, 5, 3); rk(0.905, 8, 6, 3); rk(0.9, 14, 3, 2); rk(0.09, 0, 6, 3); rk(-0.7, 0, 8, 4); rk(-0.71, 8, 4, 3); }
        }
        for (i = 0; i < w * (G.s ? 0.3 : 0.7); i++) { x = Math.floor(rnd(i + 850) * w); y = Math.round((G.near[x] - G.yn) / C) + 3 + Math.floor(rnd(i + 860) * 34); block(buf, w, h, x, y, u32(blend(K.near, K.h3, 0.45))); block(buf, w, h, x, y - 1, u32(blend(K.near, K.h3, 0.45))); }
      });
      slide();
    }
    function millC() { return tm > 0.5 ? blend(K.far, [240, 244, 255], mix(0.62, 0.3, night)) : blend(K.far, [84, 98, 134], mix(0.66, 0.5, night)); }
    function slide() {
      [['sky', 0.04], ['far', 0.08], ['h3', 0.13], ['near', NEAR]].forEach(function (l) {
        var y = L[l[0]].y + cam * l[1]; L[l[0]].c.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
      });
    }

    /* ---- who goes where ---- */
    function deal() {
      var by = birds.filter(function (b) { return b.job === 'dot'; }), host = [[], []];
      D.forEach(function (d, i) { d.id = i; d.star = night >= 1 ? 1 : night <= 0 ? 0 : rnd(d.gx * 13 + d.gy * 71 + 3) < night ? 1 : 0; host[d.star].push(d); });
      [birds, stars].forEach(function (pool, kind) {
        var need = host[kind].slice(), free = [];
        /* whoever is already in the right place stays */
        pool.forEach(function (b) {
          var k = -1; if (b.job === 'dot') need.some(function (d, i) { return d.gx === b.gx && d.gy === b.gy && d.colon === b.colon ? (k = i, true) : false; });
          if (k > -1) { b.dot = need[k]; need.splice(k, 1); } else free.push(b);
        });
        /* the nearest one takes each empty place */
        need.forEach(function (d) {
          var at = spot(d), best = 0, far = Infinity;
          free.forEach(function (b, i) { var q = Math.hypot(b.x - at[0], b.y - at[1]) + (b.job === 'away' ? 400 : 0); if (q < far) { far = q; best = i; } });
          var b = free.splice(best, 1)[0]; if (!b) return;
          if (kind && b.a < 0.05) { b.x = at[0]; b.y = at[1]; b.vx = b.vy = 0; }
          b.job = 'dot'; b.dot = d; b.gx = d.gx; b.gy = d.gy; b.colon = d.colon; b.wait = kind ? rnd(b.id + 7) * 0.35 : rnd(b.id + 7) * 0.5;
        });
        /* the spare ones sit on the edge of the terminal, the rest fly off behind the hills */
        var seats = kind ? 0 : G.s ? 5 : 13, taken = {};
        free.forEach(function (b) { if (b.job === 'seat' && b.seat < seats && !taken[b.seat]) taken[b.seat] = b; else b.job = 'away'; b.dot = null; });
        for (var s = 0; s < seats; s++) if (!taken[s]) {
          var c = free.filter(function (b) { return b.job !== 'seat'; })[0]; if (!c) break;
          c.job = 'seat'; c.seat = s; c.wait = 0.3 + rnd(c.id) * 0.9;
        }
      });
      J = lines(D); busy = clock + 4;
    }
    function spot(d) { var s = mix(G.sp, G.spUp, up); return [mix(G.cx, W / 2, up) + d.gx * s, mix(G.ty, G.tyUp, up) + (up ? 0 : Math.min(0, cam) * 0.2) + d.gy * s * 1.06]; }
    function aim(b, kind, edge) {
      if (b.job === 'dot') { var p = spot(b.dot); b.tx = p[0]; b.ty = p[1]; }
      else if (b.job === 'seat') { var w = edge.w - 60, n = G.s ? 5 : 13; b.tx = edge.x + 30 + w * ((b.seat + 0.5) / n + (rnd(b.seat + 3) - 0.5) * 0.09); b.ty = edge.y - 3.6 * G.unit * 1.15; }
      else { b.tx = kind ? b.x : W + 80 + b.id * 3; b.ty = kind ? b.y : G.gy - 90 - (b.id % 9) * 14; }
    }

    /* ---- what moves ---- */
    function move(dt) {
      if (opt.act) return 0;
      var p = pane.getBoundingClientRect(), o = stage.getBoundingClientRect(), edge = { x: p.left - o.left, y: p.top - o.top, w: p.width }, calm = still(), most = 0;
      /* in a gale someone is always being carried off, and has to fly back */
      if (!calm && gale > 0.55 && night < 0.5 && clock > puff) { puff = clock + 1.1 + rnd(clock) * 1.6; var lost = birds[Math.floor(rnd(clock * 3) * BIRDS)]; if (lost.job === 'dot') { lost.vx += 640; lost.vy -= 120; } }
      [birds, stars].forEach(function (pool, kind) {
        pool.forEach(function (b) {
          aim(b, kind, edge);
          var see = kind ? (b.job === 'dot' ? 1 : 0) : 1; b.a = calm ? see : clamp(b.a + (see ? dt : -dt) * 1.6);
          if (calm) { b.x = b.tx; b.y = b.ty; b.vx = b.vy = 0; b.wait = 0; return; }
          if (b.wait > 0) { b.wait -= dt; most = 9; return; }
          if (!kind && b.shy > clock) { b.tx += b.fx * 90 + (b.id % 5 - 2) * 14; b.ty -= 90 + b.id % 4 * 18; }
          var dx = b.tx - b.x, dy = b.ty - b.y, far = Math.hypot(dx, dy), k = kind ? 34 : b.job === 'seat' ? 30 : 22, c = 2 * Math.sqrt(k) * 0.9;
          if (b.job === 'seat' && far < 60 && !(b.shy > clock)) { b.y += dy * Math.min(1, dt * 14); b.x += dx * Math.min(1, dt * 8); b.vx = b.vy = 0; dy = dx = 0; }
          /* a long way to go: lean into a curve instead of a straight line */
          var ax = clamp(dx, -240, 240) * k - b.vx * c, ay = clamp(dy, -240, 240) * k - b.vy * c, turn = kind ? 0 : Math.min(far, 200) * 7 * (b.id % 2 ? 1 : -1);
          if (far > 8) { ax += -dy / far * turn; ay += dx / far * turn; }
          /* a pointer that moves scares the birds near it: off they go, and back they come. For the next few
             seconds they've seen it before, and one that only rests there never bothers them */
          if (!kind && b.job !== 'away') {
            var qx = b.x - ptr.x, qy = b.y - ptr.y, q = Math.hypot(qx, qy) || 1;
            if (q < 64 && clock - ptr.t < 0.25 && clock > (b.calm || 0)) { b.shy = clock + 0.9 + rnd(b.id + 21) * 0.7; b.calm = b.shy + 5.2 + rnd(b.id + 31) * 0.8; b.fx = qx / q; b.vy -= 190; b.vx += b.fx * 170; if (b.job === 'seat') b.y -= 8; }
          }
          b.vx += ax * dt; b.vy += ay * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.job !== 'away' || b.x < W + 40) most = Math.max(most, Math.hypot(b.vx, b.vy));
        });
      });
      return most;
    }
    function tints() {
      var dark = tm > 0.5; return {
        t: dark ? blend([205, 214, 244], K.ink, 0.5) : [51, 53, 74], p: dark ? [250, 179, 135] : [196, 84, 24], s: dark ? [127, 132, 156] : [96, 100, 124], n: dark ? [150, 106, 78] : [138, 90, 58],
        b: dark ? [137, 180, 250] : [26, 86, 214], w: dark ? [236, 239, 250] : [255, 255, 255], k: dark ? [30, 30, 46] : [40, 42, 60], y: dark ? [249, 226, 175] : [240, 178, 40], r: dark ? [243, 139, 168] : [205, 40, 62],
        g: dark ? [166, 227, 161] : [64, 140, 52], c: dark ? [148, 226, 213] : [13, 110, 117], m: dark ? [203, 166, 247] : [122, 48, 208], v: dark ? [180, 190, 254] : [74, 87, 201]
      };
    }
    /* a place for the dog in whatever he's driving: where his collar goes, and which way he looks */
    function ride(px, py, b, right) { him.ride = { x: px, y: py, b: b, right: right }; }
    /* what sky-days.js draws with */
    function kit(x, mx, my, b, lift, t, C2, B) {
      return { x: x, mx: mx, my: my, b: b, lift: lift, t: t, C2: C2, B: B, G: G, K: K, W: W, H: H, NEAR: NEAR, cam: cam, up: up, tm: tm, night: night, calm: still(), at: function (px, py) { him.x = px; him.y = py; him.far = true; }, ride: ride, blend: blend, css: css, rnd: rnd, ease: ease, clamp: clamp, mix: mix,
        ground: function (px) { return G.near[clamp(Math.round(px / C), 0, G.cols - 1)] + cam * NEAR; } };
    }
    /* he, and what he is up to */
    function monk(what, x, mx, my, b, lift, t, bar) {
      var calm = still(), dark = tm > 0.5, i, j, k, C2 = tints();
      C2.d = blend(C2.p, K.near, 0.28);
      var B = function (c, a, q, w, h, up) { if (part && (part === 1) === (c === 't' || c === 'p' || c === 'd')) return; x.fillStyle = css(typeof c === 'string' ? C2[c] : c); x.fillRect(mx + a * b, my + q * b + (up ? lift : 0), w * b + 0.3, h * b + 0.3); };
      var pose = function (g, a, q) { g.forEach(function (row, y) { for (var i = 0; i < row.length; i++) if (row[i] !== '.') B(row[i], a + i, q + y, 1, 1); }); };
      var seated = function () { B('v', 2, 12, 9, 1); bar(MONK_R, C2.p); bar(MONK_T, C2.t); };
      var steam = function (a, q, n, c) { for (var i = 0; i < n; i++) { var k = calm ? (i + 1) / (n + 1) : (t * 0.35 + i / n) % 1; x.globalAlpha = Math.sin(Math.PI * k) * 0.7; B(c || (dark ? K.ink : [255, 255, 255]), a + Math.sin(k * 6 + i * 2) * 0.8, q - k * 4.6, 0.8, 0.8); } x.globalAlpha = 1; };
      var glow = function (c, a, q, w, h, n) { x.globalAlpha = n * (0.05 + 0.95 * night); B(c, a, q, w, h); B(c, a + w * 0.12, q - h * 0.1, w * 0.76, h * 1.2); x.globalAlpha = 1; };
      var lamp = function () {
        if (night <= 0) return; var a = -4, q = 9;
        x.globalAlpha = 0.05 * night; [7, 5, 3.2].forEach(function (g) { [[1, 0.5], [0.8, 0.78], [0.5, 1]].forEach(function (e) { B('y', a + 1 - g * e[0], q + 1 - g * e[1], 2 * g * e[0], 2 * g * e[1]); }); }); x.globalAlpha = 1;
        B(K.near, a, q - 1, 2, 4); x.globalAlpha = night; B('y', a, q, 2, 2); x.globalAlpha = 1;
      };
      /* where the hill's edge is, for whoever leaves the cushion */
      var ground = function (px) { return G.near[clamp(Math.round(px / C), 0, G.cols - 1)] + cam * NEAR; };

      var X = window.SkyDays, E = kit(x, mx, my, b, lift, t, C2, B); E.pose = pose; E.POSE = POSE; E.seated = seated; E.steam = steam; E.glow = glow; E.bar = bar;
      if (own) { own.draw(E); return; }
      if (what === 'wave') {
        /* facing you, one hand up */
        var wag = Math.sin((clock - waved) * 11) * 0.7, face = dark ? 'k' : 'w', low = 0;
        if (SITS.test(doing)) { bar(MONK_R, C2.p); bar(MONK_T, C2.t); low = lift / b; } else pose(POSE.stand, 1, 0);
        B('p', 9.6, 3 + low, 1.7, 3); B('p', 10.2 + wag * 0.3, 1.6 + low, 1.4, 2); B('t', 10 + wag, -0.2 + low, 1.8, 1.9);
        var wink = (clock - waved) % 1.9 > 1.75 ? 0.25 : 0.9; B(face, 5.1, 1.2 + low + (0.9 - wink) / 2, 0.7, wink); B(face, 7.2, 1.2 + low + (0.9 - wink) / 2, 0.7, wink); B('r', 4.4, 2.3 + low, 0.7, 0.45); B('r', 7.9, 2.3 + low, 0.7, 0.45);
        return;
      }
      if (X && X.act[what]) { X.act[what](E); return; }
      if (what === 'meditate') {
        lamp(); seated();
        [[9.8, -1.2, 0.8], [11.4, -4, 1], [13.4, -7.2, 1.3]].forEach(function (q, i) {
          var a = calm ? 0.8 : 0.85 * ease(((t - i * 0.35 + 70) % 7 - 1.8) / 1) * (1 - ease(((t - i * 0.35 + 70) % 7 - 4) / 1.1));
          x.globalAlpha = a; B(K.ink, q[0], q[1] - (calm ? 0 : a * 0.4), q[2], q[2], 1); x.globalAlpha = 1;
        });
      } else if (what === 'sleep' || what === 'phone') {
        lamp(); B('v', -1, 12, 16, 1); var br = calm ? 0 : -0.25 * (1 - Math.cos(2 * Math.PI * t / 7));
        B(dark ? [166, 173, 200] : [233, 235, 243], -0.8, 10.4, 4.6, 1.6); B('t', 0.3, 7.4, 2.6, 3.6); B('t', -0.2, 7.9, 3.6, 2.6);
        B('p', 3.2, 9, 11, 3); B('p', 4.5, 8.2 + br, 7.5, 1.2 - br); B('d', 3.2, 11, 11, 1);
        if (part) return;
        if (what === 'sleep') for (i = 0; i < 3; i++) {
          k = calm ? (i + 1) / 4 : (t / 5 + i / 3) % 1; x.globalAlpha = Math.sin(Math.PI * k) * 0.9; var z = 0.42 + k * 0.3, zx = 3 + k * 4, zy = 6.4 - k * 9;
          B(K.ink, zx, zy, 4 * z, z); B(K.ink, zx + 2 * z, zy + z, z, z); B(K.ink, zx + z, zy + 2 * z, z, z); B(K.ink, zx, zy + 3 * z, 4 * z, z); x.globalAlpha = 1;
        } else {
          /* the phone over his face, and what comes out of it */
          glow('b', -1, 3.4, 6, 6, 0.2); B('p', 4.6, 5.4, 1.2, 4); B('t', 3.9, 4.6, 1.6, 1.4); B('k', 1.2, 4.2, 3.2, 1.2); B('b', 1.5, 5.2, 2.6, 0.5);
          for (i = 0; i < 3; i++) { k = calm ? (i + 1) / 4 : (t / 4 + i / 3) % 1; x.globalAlpha = Math.sin(Math.PI * k) * 0.95; zx = 1.6 + Math.sin(i * 2 + k * 5) * 1.6; zy = 3 - k * 7; var hc = ['r', 'b', 'y'][i];
            if (i) B(hc, zx, zy, 1.6, 1.1), B(hc, zx, zy + 1, 0.6, 0.6); else { B(hc, zx, zy, 0.8, 0.8); B(hc, zx + 1.2, zy, 0.8, 0.8); B(hc, zx, zy + 0.6, 2, 0.8); B(hc, zx + 0.6, zy + 1.3, 0.8, 0.7); } x.globalAlpha = 1; }
        }
      } else if (what === 'workout') {
        k = calm ? 0 : (t % 2.6) / 2.6; pose(k < 0.45 ? POSE.down : POSE.up, 0, 0);
        if (!calm && k > 0.45 && k < 0.75) { x.globalAlpha = 0.8; B('b', -1.6, 3 + k * 4, 0.7, 1.1); B('b', 13.8, 2.4 + k * 4, 0.7, 1.1); x.globalAlpha = 1; }
      } else if (what === 'run') {
        /* along the ridge, out of sight, and back */
        var from = G.s ? -20 : G.left - 60, to = W + 20, lap = (to - from) / (G.s ? 62 : 92), u = calm ? 0.5 : (t % (lap * 2)) / lap, back = u > 1, rx = calm ? G.mx : back ? to - (u - 1) * (to - from) : from + u * (to - from), ry = Math.min(ground(rx - 6), ground(rx + 6));
        E.at(rx, ry - 12 * b); x.save(); x.translate(rx, ry); x.scale(back ? -1 : 1, 1); x.translate(-mx - 5.5 * b, -my - 12 * b);
        i = calm ? 1 : Math.floor(t * 9) % 4; pose(POSE.run[i], 0, i % 2 ? -0.5 : 0);
        if (!calm) for (j = 0; j < 3; j++) { k = (t * 2.4 + j / 3) % 1; x.globalAlpha = (1 - k) * 0.5; B(blend(K.near, K.low, 0.5), -1 - k * 4, 11.4 - k * 1.6, 1 - k * 0.4, 1 - k * 0.4); } x.globalAlpha = 1;
        x.restore();
      } else if (what === 'walk') {
        /* off for food and back again */
        var wide = Math.min(G.w * 0.2, 130), w4 = calm ? 0 : t * 0.22, side = Math.sin(w4) * wide, dir = Math.cos(w4) < 0 ? -1 : 1, ox = G.mx + side, oy = Math.min(ground(ox - 6), ground(ox + 6));
        E.at(ox, oy - 12 * b); x.save(); x.translate(ox, oy); x.scale(dir, 1); x.translate(-mx - 5.5 * b, -my - 12 * b);
        pose(POSE.walk[calm ? 0 : Math.floor(t * 3.4) % 2], 0, 0); B('n', 8, 8.4, 3.4, 3); B('w', 8.6, 7.6, 2, 1); steam(9.4, 7, 2); x.restore();
      } else if (what === 'desk') {
        /* from behind: two screens, the chair, and the back of his head */
        [[-7.4, 0], [9.8, 1]].forEach(function (m) {
          glow('b', m[0] - 1, -2, 15, 10, 0.1); B('k', m[0], -1, 11, 8); B(dark ? [24, 24, 37] : [47, 49, 74], m[0] + 0.7, -0.3, 9.6, 6.4); B('k', m[0] + 4.5, 7, 2, 1.4);
          for (var l = 0; l < 6; l++) { var row = l + (calm ? 0 : Math.floor(t * 0.7 + m[1] * 3)), q = rnd(row * 3 + m[1] * 40); B(['b', 'm', 'g', 'y', 'c', 'p'][Math.floor(rnd(row + 9 + m[1]) * 6)], m[0] + 1.4 + (row % 3) * 0.9, 0.3 + l, 1.2 + q * 2.4, 0.55); B('s', m[0] + 3.1 + (row % 3) * 0.9 + q * 2.4, 0.3 + l, 0.8 + rnd(row + 70) * 1.8, 0.55); }
        });
        B('n', -8, 8.2, 29, 1.2); B(blend(C2.n, K.near, 0.35), -7, 9.4, 1.4, 3.6); B(blend(C2.n, K.near, 0.35), 18.6, 9.4, 1.4, 3.6);
        B('w', 0.6, 6.7, 1.7, 1.6);
        var tap = calm ? 0 : Math.floor(t * 5) % 2 * 0.3; B('p', 2, 7.2 - tap, 2, 1.4); B('p', 9, 7.5 - (0.3 - tap), 2, 1.4);
        B('t', 5, 3, 3, 4); B('t', 4, 3.8, 5, 2.4); B('p', 3.4, 6.6, 6.2, 4.4); B('k', 4, 7.8, 5, 3.6); B(blend(C2.k, C2.s, 0.4), 4, 7.8, 5, 0.6); B('k', 6, 11.4, 1, 1); B('k', 4.2, 12.3, 4.6, 0.7);
      } else if (what === 'eat' || what === 'book' || what === 'nerd' || what === 'tv') {
        if (what === 'book') lamp();
        if (what === 'tv') {
          /* the set, with its light on everything near */
          var ch = calm ? 1 : Math.floor(t * 1.3), sc = [C2.b, C2.m, C2.c, C2.p, C2.v][ch % 5], sx = 16;
          glow(sc, sx - 13, -1, 27, 13, 0.09 + (calm ? 0 : 0.03 * Math.sin(t * 9)));
          B('k', sx, 0, 14, 9.4); B(blend(sc, C2.k, 0.25), sx + 0.9, 0.9, 12.2, 7); B(blend(sc, [255, 255, 255], 0.45), sx + 2 + (ch * 3) % 7, 3, 2.6, 4.9); B(blend(sc, C2.k, 0.6), sx + 0.9, 6.4, 12.2, 1.5); B('w', sx + 3 + (ch * 5) % 6, 1.8, 1.2, 1.2);
          B('r', sx + 12, 8.3, 0.6, 0.6); B('n', sx + 1.4, 9.4, 11, 3.4); B(blend(C2.n, K.near, 0.4), sx + 1.4, 11, 11, 0.4);
        }
        if (what === 'nerd') {
          /* a rack that he can't leave alone */
          B('k', 15, 1, 8, 12); for (i = 0; i < 5; i++) { B(blend(C2.k, C2.s, 0.55), 15.6, 1.8 + i * 2.2, 6.8, 1.6); for (j = 0; j < 3; j++) { k = calm ? 1 : rnd(Math.floor(t * (2 + j)) * 7 + i * 31 + j) > 0.4 ? 1 : 0.25; x.globalAlpha = k; B(['g', 'b', 'y'][(i + j) % 3], 16.1 + j * 1.1, 2.3 + i * 2.2, 0.6, 0.6); } x.globalAlpha = 1; B(K.near, 20, 2.3 + i * 2.2, 2, 0.5); }
          x.strokeStyle = css(C2.c); x.lineWidth = Math.max(1, b * 0.35); x.beginPath(); x.moveTo(mx + 15 * b, my + 9 * b); x.bezierCurveTo(mx + 12.5 * b, my + 14 * b, mx + 12.5 * b, my + 8 * b, mx + 10.4 * b, my + 10 * b); x.stroke();
        }
        seated();
        if (what === 'eat') {
          B('n', 0, 11, 13, 0.8); B('n', 0.8, 11.8, 1, 1.4); B('n', 11.2, 11.8, 1, 1.4);
          B('w', 3.4, 9.9, 6.2, 1.1); B('y', 4.2, 8.9, 4.6, 1); B('p', 5, 8.3, 2.6, 0.7); B('g', 6.8, 8.5, 0.7, 0.6); steam(6, 8, 3);
          k = calm ? 0 : ease((Math.sin(t * 1.5) + 0.2) * 1.5); var ex = mix(10, 8.2, k), ey = mix(8.4, 3.6, k); B('p', 9.6, 5.2, 1.8, 2.6, 1); B('p', mix(10.4, 9, k), mix(7, 4.6, k), 1.8, 1.4); B('t', ex, ey, 1.4, 1.2); B('s', ex - 1.7, ey + 0.2, 1.9, 0.5);
          B('c', 11.2, 9.4, 1.3, 1.6);
        } else if (what === 'book') {
          var flip = calm ? 0 : clamp((t % 5.5) / 0.7); B('m', 2, 6.6, 9, 4); B('w', 2.5, 6.2, 3.9, 3.9); B('w', 6.6, 6.2, 3.9, 3.9);
          for (i = 0; i < 3; i++) { B('s', 3, 7 + i, 2.8, 0.35); B('s', 7.1, 7 + i, 2.8, 0.35); } B('m', 6.35, 6.2, 0.4, 4.2);
          if (flip < 1) { k = Math.cos(Math.PI * flip); B(blend(C2.w, C2.s, 0.18), k > 0 ? 6.5 : 6.5 + 3.9 * k, 5.9, Math.abs(3.9 * k), 3.9); }
          B('t', 1.2, 8.6, 1.5, 1.3); B('t', 10.3, 8.6, 1.5, 1.3);
        } else if (what === 'nerd') {
          B('k', 4, 1.6, 2, 1.5, 1); B('k', 7, 1.6, 2, 1.5, 1); B('k', 6, 2, 1, 0.5, 1); B('c', 4.5, 1.9, 1, 0.8, 1); B('c', 7.5, 1.9, 1, 0.8, 1);
          glow('b', 2.6, 2, 8, 6, 0.12); B('s', 2.6, 6.8, 7.8, 4.4); B(blend(C2.s, [255, 255, 255], 0.2), 2.6, 6.8, 7.8, 0.5); B('b', 6, 8.5, 1, 1); B(blend(C2.s, K.near, 0.4), 2, 11.1, 9, 0.7);
          tap = calm ? 0 : Math.floor(t * 6) % 2; B('t', 1, 9.6 - tap * 0.35, 1.6, 1.2); B('t', 10.4, 9.6 - (1 - tap) * 0.35, 1.6, 1.2);
          /* ones and zeros */
          for (i = 0; i < 4; i++) { k = calm ? (i + 1) / 5 : (t / 4.5 + i / 4) % 1; x.globalAlpha = Math.sin(Math.PI * k) * 0.9; var gx = -1 + i * 1.6 + Math.sin(k * 4 + i) * 0.8, gy = 3 - k * 9; if (i % 2) { B('g', gx, gy, 0.6, 2.2); B('g', gx - 0.5, gy + 0.3, 0.5, 0.5); } else { B('g', gx, gy, 1.6, 0.5); B('g', gx, gy + 1.7, 1.6, 0.5); B('g', gx, gy, 0.5, 2.2); B('g', gx + 1.1, gy, 0.5, 2.2); } } x.globalAlpha = 1;
        } else {
          B('r', 11.4, 9.2, 2.6, 2.8); B('w', 12.2, 9.2, 0.9, 2.8); B('y', 11.4, 8.3, 2.6, 1); B('w', 12, 7.8, 1.2, 0.8);
          if (!calm) { k = (t % 2.4) / 0.7; if (k < 1) { B('p', 10, 6, 1.8, 2); B('w', mix(12, 7.6, k), mix(7.6, 3.4, k) - Math.sin(Math.PI * k) * 1.6, 0.9, 0.9); } }
        }
      } else if (what === 'cook') {
        /* a proper kitchen: hat, wok, fire */
        pose(POSE.stand, 1, 0); B('w', 4, -2.4, 5, 2); B('w', 3.4, -3.8, 6.2, 1.8); B(blend(C2.w, C2.s, 0.3), 4, -0.6, 5, 0.5); B('w', 4.6, 5.4, 3.8, 3);
        B('s', -4, 8.4, 21, 4.6); B(blend(C2.s, [255, 255, 255], 0.3), -4, 8.4, 21, 0.7); B(blend(C2.s, K.near, 0.35), -2.8, 10, 6, 2.4); B(blend(C2.s, K.near, 0.35), 10, 10, 6, 2.4); [4.6, 6.2, 7.8].forEach(function (a) { B('k', a, 10, 0.8, 0.8); });
        var tossT = calm ? 0.5 : (t % 2.2) / 2.2, shake = tossT < 0.18 ? Math.sin(tossT / 0.18 * Math.PI) : 0, big = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 0.7);
        glow('y', 7, 0, 13, 10, 0.12);
        for (i = 0; i < 5; i++) { var fh = (1 + rnd(Math.floor(t * 9) * (calm ? 0 : 1) + i * 13) * 1.6) * (1 + big * 0.5); B(i % 2 ? 'y' : 'p', 10.8 + i * 1.1, 8.4 - fh, 1.1, fh); }
        B('k', 10, 5.6 - shake * 0.9, 7, 1.2); B('k', 10.8, 6.6 - shake * 0.9, 5.4, 0.8); B('n', 7.6, 5.5 - shake * 0.9, 2.6, 0.7); B('p', 7.6, 4.8, 1.4, 1.8); B('t', 7.8, 5.2 - shake * 0.6, 1.4, 1.4);
        for (i = 0; i < 6; i++) { k = clamp((tossT - 0.1 - i * 0.02) / 0.62); var hgh = Math.sin(Math.PI * k) * (4.5 + rnd(i + 3) * 3); B(['g', 'r', 'y', 'p', 'g', 'w'][i], 10.9 + i * 0.95 + Math.sin(k * 6 + i) * 0.4, 5 - hgh, 0.9, 0.9); }
        B('c', -2.6, 5.6, 4.6, 2.9); B(blend(C2.c, K.near, 0.3), -2.6, 5.6, 4.6, 0.6); B('k', -0.8, 4.9, 1, 0.7); steam(-0.6, 4.4, 3);
      } else if (what === 'lazy') {
        /* a hammock between two posts, shades on */
        var rock = calm ? 0 : Math.sin(t * 0.9) * 0.06; B('n', -7, 1, 1.4, 12); B('n', 18.6, 1, 1.4, 12); B(blend(C2.n, K.near, 0.3), -7, 1, 1.4, 0.8); B(blend(C2.n, K.near, 0.3), 18.6, 1, 1.4, 0.8);
        x.save(); x.translate(mx + 6.5 * b, my + 2 * b); x.rotate(rock); x.translate(-mx - 6.5 * b, -my - 2 * b);
        x.strokeStyle = css(C2.w); x.lineWidth = Math.max(1, b * 0.4); x.beginPath(); x.moveTo(mx - 6 * b, my + 2.4 * b); x.lineTo(mx - 2.4 * b, my + 7 * b); x.moveTo(mx + 19 * b, my + 2.4 * b); x.lineTo(mx + 15.4 * b, my + 7 * b); x.stroke();
        B('t', -0.6, 4.4, 3.4, 3.4); B('t', -0.1, 4, 2.4, 4.2); B('k', -0.4, 5, 3.4, 1); B('p', 2.8, 5.8, 10, 2.6); B('p', 4, 5, 6, 1); B('t', 12.6, 5.6, 1.4, 1.6);
        for (i = 0; i < 18; i++) { k = (i / 17 - 0.5) * 2; B(i % 2 ? 'c' : 'b', -2.6 + i, 7 + (1 - k * k) * 2, 1, 1.5); } x.restore();
        B('n', 12.6, 11.4, 4.4, 0.8); B('n', 14.4, 12, 0.8, 1); B('y', 14, 9.2, 1.7, 2.2); B('r', 14.6, 8, 0.4, 1.3); B('w', 14, 9.2, 1.7, 0.5);
      } else if (what === 'photo') {
        /* camera up, and now and then a flash and a picture */
        pose(POSE.stand, 1, 0); k = calm ? 0.02 : (t % 6) / 6; B('p', 3, 3.6, 2, 2.4); B('p', 8, 3.6, 2, 2.4); B(blend(C2.s, C2.w, 0.25), 3.6, 0.9, 5.8, 3.2); B('s', 5.2, 0.2, 2.2, 0.8); B('k', 5.1, 1.2, 2.8, 2.7); B('c', 5.7, 1.8, 1.6, 1.5); B('w', 5.8, 1.8, 0.6, 0.6); B('t', 3, 2.2, 1.1, 1.8); B('t', 9.2, 2.2, 1.1, 1.8);
        B('n', 2.8, 6, 7.4, 0.5); B('k', 11.4, 9, 4, 3.4); B(blend(C2.k, C2.s, 0.4), 11.4, 9, 4, 0.7); B('p', 12.6, 10.4, 1.6, 0.6);
        if (k < 0.05) { x.globalAlpha = 1 - k * 14; B([255, 255, 255], 8.2, -0.6, 1.6, 1.6); B([255, 255, 255], 6.6, 0, 4.8, 0.5); B([255, 255, 255], 8.8, -2.4, 0.5, 5); x.globalAlpha = Math.max(0, 0.16 - k * 3); B([255, 255, 255], 1, -6, 16, 13); x.globalAlpha = 1; }
        var pk = calm ? 0.45 : clamp((k - 0.06) / 0.7); if (pk > 0 && pk < 1) { x.globalAlpha = Math.min(1, pk * 6, (1 - pk) * 4); var py = 1 - pk * 9, pX = 12 + Math.sin(pk * 7) * 1.2; B([255, 255, 255], pX, py, 5, 5.6); B(K.mid, pX + 0.6, py + 0.6, 3.8, 3.4); B(K.low, pX + 0.6, py + 2, 3.8, 1); B(K.h3, pX + 0.6, py + 3, 3.8, 1); B(night > 0.5 ? 'w' : 'y', pX + 3, py + 1, 0.8, 0.8); x.globalAlpha = 1; }
      } else if (what === 'write') {
        /* a low desk, a pen, and pages that turn into birds */
        lamp(); seated(); var ink = picked.c || C2.m, pen = calm ? 0.5 : (t * 0.55) % 1, line = calm ? 1 : Math.floor(t * 0.55) % 4;
        B('n', -1, 10.6, 16, 0.9); B(blend(C2.n, K.near, 0.35), 0, 11.5, 1, 1.6); B(blend(C2.n, K.near, 0.35), 14, 11.5, 1, 1.6);
        B('w', 3, 9.2, 6.6, 1.5); for (i = 0; i < line; i++) B(ink, 3.6, 9.4 + i * 0.36, 5.2, 0.2); B(ink, 3.6, 9.4 + line * 0.36, 5.2 * pen, 0.2);
        B('p', 9, 7, 1.8, 1.8); B('t', 4.4 + pen * 5, 8.2, 1.4, 1.1); B(ink, 5.2 + pen * 5, 6.4, 0.5, 2.2); B('w', 5.5 + pen * 5, 5.2, 0.6, 1.5);
        B('w', 11.4, 9.4, 3, 1.2); B(blend(C2.w, C2.s, 0.3), 11.6, 9.9, 2.6, 0.25); B(ink, 11.2, 9, 1.1, 0.5);
        for (i = 0; i < 3; i++) {
          k = calm ? 0.3 + i * 0.25 : (t / 11 + i / 3) % 1; var fx = 12 - k * (G.s ? 40 : 62) * k, fy = 9 - k * (G.s ? 21 : 27) + Math.sin(k * 11 + i) * 1.6, fold = clamp((k - 0.16) / 0.12);
          x.globalAlpha = Math.min(1, k * 14, (1 - k) * 4);
          if (fold < 1) { B('w', fx, fy, 3 * (1 - fold * 0.4), 3.6 * (1 - fold * 0.6)); if (fold < 0.3) for (j = 0; j < 3; j++) B(ink, fx + 0.5, fy + 0.7 + j * 0.8, 2, 0.3); }
          else WING[calm ? 0 : [0, 1, 2, 1][Math.floor(t * 6 + i) % 4]].forEach(function (row, y) { for (var q = 0; q < 5; q++) if (row[q] === '#') B(q === 2 ? ink : dark ? 'w' : blend(C2.s, C2.w, 0.35), fx + q * 0.8, fy + y * 0.8, 0.8, 0.8); });
          x.globalAlpha = 1;
        }
      } else if (what === 'build') {
        /* the workbench: whatever project is picked, he's putting that one together */
        lamp(); pose(POSE.stand, 1, 0); var c0 = picked.c || C2.b, ago = clock - picked.since, art = THING[picked.i % THING.length], done = calm ? 1 : ease(clamp(ago / 1.1)), hit = calm ? 0 : (t * 1.5) % 1, sw = hit < 0.25 ? hit / 0.25 : 1 - (hit - 0.25) / 0.75;
        B('b', 3.6, 0.6, 6, 0.8); B(blend(C2.n, C2.k, 0.2), 4.4, 5.6, 4.2, 4.4);
        B('n', 8.6, 9.6, 16, 1.2); B(blend(C2.n, K.near, 0.35), 9.6, 10.8, 1.3, 2.2); B(blend(C2.n, K.near, 0.35), 22.2, 10.8, 1.3, 2.2); B('r', 21.2, 8.2, 2.6, 1.4); B('s', 21.8, 7.6, 1.4, 0.6);
        glow(c0, 11, 0, 11, 10, 0.12);
        art.forEach(function (row, y) { for (var q = 0; q < row.length; q++) { var ch = row[q]; if (ch === '.') continue; var late = clamp((done - (y + q) / 34) * 3), up1 = (1 - late) * 7; if (late <= 0) continue; x.globalAlpha = late; B(ch === '#' ? c0 : ch === 'o' ? blend(c0, C2.k, 0.45) : ch, 12.4 + q * 0.92, 1.7 + y * 0.99 - up1, 1, 1.05); } }); x.globalAlpha = 1;
        /* the hammer, and a spark when it lands */
        var hx = 11.2, hy = mix(3.4, 7.6, sw); seg2(8.4, 4.9, hx - 0.8, hy + 0.9); B('t', hx - 1.4, hy + 0.3, 1.4, 1.3); B('n', hx, hy + 0.5, 2, 0.6); B('s', hx + 1.6, hy - 0.4, 1.2, 2.3);
        if (!calm && hit > 0.22 && hit < 0.5) for (i = 0; i < 6; i++) { k = (hit - 0.22) / 0.28; x.globalAlpha = 1 - k; B('y', 13 + Math.cos(i * 1.1 - 2.6) * k * 4, 8.4 + Math.sin(i * 1.1 - 2.6) * k * 4, 0.6, 0.6); } x.globalAlpha = 1;
      } else if (what === 'traffic') jam(x, mx, my, b, t, C2, B);
      function seg2(a, q, a2, q2) { for (var i = 0; i <= 6; i++) B('p', mix(a, a2, i / 6) - 0.7, mix(q, q2, i / 6) - 0.7, 1.4, 1.4); }
      var sits = { meditate: 1, eat: 1, book: 1, tv: 1 }[what];
      if (sits && X && fest && X.FEST[fest].hat) X.hat(E);
      var bald = !(fest && X.FEST[fest].hat);
      /* rain: out comes the umbrella; a gale turns it inside out */
      if (/^(drizzle|rain|storm)$/.test(wx) && (sits || what === 'nerd') && bald) {
        B('s', 6.3, -6, 0.5, 4); var over = gale > 0.6;
        [[0, 3], [-1.6, 6], [-2.8, 9], [-3.4, 10.2]].forEach(function (q, i) { B(i % 2 ? 'm' : 'v', 6.5 - q[1], over ? -6.4 - i : -9.4 + i, q[1] * 2, 1.05); }); if (!over) for (i = 0; i < 5; i++) B('m', -3.4 + i * 4.4, -5.4, 2.2, 0.7);
      }
      /* sun: shades */
      if (wx === 'clear' && night < 0.1 && (what === 'eat' || what === 'book') && bald) { B('k', 3.8, 1.5, 5.4, 0.5, 1); B('k', 4, 1.6, 2.1, 1.3, 1); B('k', 6.9, 1.6, 2.1, 1.3, 1); }
      /* wind: his scarf */
      if (gale > 0.2 && (sits || what === 'nerd' || what === 'photo' || what === 'cook')) { k = sits || what === 'nerd' ? 0 : 1; B('r', 4.2 + k, 3.4, 4.6, 1.1, 1); for (i = 0; i < 3 + gale * 7; i++) B(i % 3 === 2 ? 'w' : 'r', 8.4 + k + i * 0.92, 3.3 + Math.sin((calm ? 0 : t * 11) - i * 0.75) * (0.2 + i * 0.13), 1, 1.2, 1); }
    }
    /* the evening commute, or the morning one: the same road, the same people */
    function jam(x, mx, my, b, t, C2, B) {
      var dark = tm > 0.5, calm = still(), go = calm ? 0 : t / 4.6, n = Math.floor(go), creep = (n + ease((go - n) * 2.4)) * 7, y0 = 13, a0 = ((G.s || up > 0.02 ? 0 : G.left - 40) - mx) / b, a1 = (W - mx) / b, i, k;
      var road = dark ? blend([58, 60, 80], K.near, 0.25) : blend([120, 124, 146], K.h3, 0.2), lineC = dark ? [205, 214, 244] : [255, 255, 255], hy2 = place !== 'bay';
      /* the freeway stands on its own legs */
      for (i = Math.floor((a0 + creep) / 34) - 1; i * 34 - creep < a1; i++) { k = i * 34 - creep; B(blend(road, K.near, 0.4), k, y0 + 3, 4, 60); B(blend(road, K.near, 0.4), k - 2, y0 + 3, 8, 1.4); }
      B(road, a0, y0, a1 - a0, 3); B(blend(road, [255, 255, 255], 0.22), a0, y0, a1 - a0, 0.6); B(blend(road, K.near, 0.35), a0, y0 + 2.4, a1 - a0, 0.8);
      for (i = Math.floor((a0 + creep) / 6) - 1; i * 6 - creep < a1; i++) B(lineC, i * 6 - creep, y0 + 1.3, 2.6, 0.5);
      /* everyone else, bumper to bumper */
      var paintC = [C2.b, C2.s, C2.r, C2.w, C2.g, C2.m, C2.c, blend(C2.s, C2.k, 0.6)], stop = calm || (go - n) > 0.42, glass = blend(K.mid, C2.k, dark ? 0.62 : 0.45);
      var car = function (art, a, body, him, id) {
        var w = art[0].length;
        if (night > 0) { x.globalAlpha = 0.12 * night; B([255, 244, 200], a + w, y0 - 4.4, 5, 3.4); B([255, 244, 200], a + w, y0 - 3.8, 8, 2.8); x.globalAlpha = 1; }
        art.forEach(function (row, y) { for (var i = 0; i < row.length; i++) { var ch = row[i], c = { r: body, g: glass, k: [34, 35, 50], y: him || w > 15 ? [255, 236, 170] : C2.y, z: C2.g, e: stop ? [255, 72, 72] : [170, 48, 58] }[ch]; if (c) B(c, a + i, y0 - 8 + y, 1, 1); } });
        if (w < 16) { B([255, 236, 170], a + w - 1, y0 - 4, 1, 1); }
        if (stop) { x.globalAlpha = 0.16 + 0.2 * night; B([255, 60, 60], a - 2.4, y0 - 5, 3, 3); x.globalAlpha = 1; }
        B([110, 114, 136], a + 2.7, y0 - 1.4, 0.9, 0.9); B([110, 114, 136], a + w - 5.3 + (w < 16 ? 1 : 0), y0 - 1.4, 0.9, 0.9);
        if (him) return;
        B(blend(C2.k, C2.s, 0.35 + rnd(id) * 0.3), a + (w < 16 ? 6.6 : 9.3), y0 - 6.8, 1.7, 1.8);
      };
      var gap = 21.6, first = Math.floor(a0 / gap) - 1;
      for (i = first; i * gap < a1 + 4; i++) {
        if (!i) continue;
        var wob = calm ? 0 : (ease(clamp((go - n) * 2.4 - 0.25 * (i > 0 ? -i * 0.3 : 0.6))) - ease((go - n) * 2.4)) * 1.6, id = i + 60, auto = hy2 && rnd(id + 3) > (place === 'both' ? 0.6 : 0.45);
        car(auto ? AUTO : CARS[id % 3], i * gap - 3 + wob + (auto ? 2 : 0), paintC[Math.floor(rnd(id + 11) * 8)], false, id);
      }
      /* his car: roof down, so you can see how it's going */
      var a = -3; car(['...................', '...................', '...r........rr.....', '.rrrrrrrrrrrrrrrr..', 'errrrrrrrrrrrrrrrry', 'rrrrrrrrrrrrrrrrrrr', '..kkk........kkk...', '..kkk........kkk...'], a, C2.p, true, 0);
      var nod = calm ? 0 : Math.sin(t * 1.3) * 0.25; B(blend(C2.p, K.near, 0.35), a + 5.4, y0 - 6.6, 5.6, 1.7); B('t', a + 6.6, y0 - 10.9 + nod, 3.2, 4.2); B('t', a + 6, y0 - 10.2 + nod, 4.4, 2.8); B('t', a + 11, y0 - 6.4, 1.6, 0.9); B('k', a + 12.4, y0 - 7, 0.6, 2);
      ride(mx + (a + 3.1) * b, my + (y0 - 4.9) * b, b, false);
      /* what he thinks of it */
      k = calm ? 0.5 : (t % 5) / 5; x.globalAlpha = Math.min(1, k * 8, (1 - k) * 5); for (i = 0; i < 3; i++) if (k > i * 0.13) B(K.ink, a + 6.2 + i * 1.7, y0 - 13.4, 0.9, 0.9); x.globalAlpha = 1;
      if (!calm && t % 7 < 0.9) { B('y', a + 21.4, y0 - 9.4, 0.6, 1.6); B('y', a + 22.8, y0 - 8.4, 1.6, 0.6); B('y', a + 22.4, y0 - 10.2, 1.1, 0.6); }
    }
    /* what stands behind him and moves with the air: the windmills' blades, the palms, the light on the water */
    var FROND = [[-4, 1], [-3, -1], [-2, -2], [0, -3], [2, -2], [3, -1], [4, 1], [-3, 2], [3, 2]];
    function behind(x, t, calm) {
      var i, j, k, px, py, c, h = C / 2, snap = function (v) { return Math.round(v / h) * h; };
      /* the sun's rays, turning slowly */
      if (sol && (wx === 'clear' || wx === 'some')) {
        var sx = sol[0], sy = sol[1] + cam * 0.04, R = (G.s ? 7.5 : 8.5) * C, high = clamp((G.gy - G.bh * 0.3 - sol[1]) / (G.bh * 0.14)) * (wx === 'some' ? 0.45 : 1);
        c = tm > 0.5 ? [255, 224, 138] : [255, 190, 46];
        if (high > 0) for (i = 0; i < 16; i++) {
          k = i * Math.PI / 8 + t * 0.05; var long = R * (i % 2 ? 1.95 : 2.5) + (calm ? 0 : Math.sin(t * 1.3 + i * 2.4) * R * 0.14);
          for (j = R * 1.42; j < long; j += C) { x.fillStyle = css(c, high * (tm > 0.5 ? 0.6 : 0.85) * (1 - (j - R * 1.42) / (long - R * 1.1))); x.fillRect(snap(sx + Math.cos(k) * j - C / 2), snap(sy + Math.sin(k) * j - C / 2), C, C); }
        }
      }
      /* glitter on a sunny lake, white caps on a windy one */
      var water = function (n, seed, draw) { for (i = 0; i < n; i++) { var q = rnd(i * 3 + seed), y = C * (2 + rnd(i * 5 + seed) * G.u * (G.s ? 0.07 : 0.085) / C); px = mix(G.at(0.02), G.at(0.78), q); py = G.wl + y; if (py > G.h3[clamp(Math.round(px / C), 0, G.cols - 1)] - C * 2) continue; draw(i, px, py + cam * 0.13); } };
      if (place === 'both' && sol && wx === 'clear') water(G.s ? 26 : 60, 1400, function (i, px, py) { k = calm ? rnd(i) : Math.sin(t * (1.1 + rnd(i + 8) * 1.6) + i * 2.1); if (k < 0.25) return; x.fillStyle = css([255, 250, 214], k * 0.95); x.fillRect(snap(px), snap(py), C * (k > 0.8 ? 2 : 1), h); if (k > 0.85) x.fillRect(snap(px) + h, snap(py) - h, C, C * 1.5); });
      if (place === 'both' && gale > 0.2) water(Math.round((G.s ? 12 : 34) * gale), 1500, function (i, px, py) { k = calm ? 0.5 : (t * (0.35 + rnd(i) * 0.3) + rnd(i + 4)) % 1; x.fillStyle = css([255, 255, 255], Math.sin(Math.PI * k) * mix(0.85, 0.35, night)); px += k * 40 * gale; x.fillRect(snap(px), snap(py), C * 2.5, h); x.fillRect(snap(px) + C, snap(py) - h, C, h); });
      /* three blades each, faster as the wind picks up, and a red light on top at night */
      c = millC();
      G.mills.forEach(function (q) {
        px = (q.x + 0.5) * C; py = q.y - (q.tall + 0.5) * C + cam * 0.08; var turn = calm ? 0.4 + q.id * 0.7 : spin * (0.86 + rnd(q.id + 60) * 0.3) + q.id * 0.7;
        for (i = calm || gale < 0.4 ? 2 : 8; i >= 0; i--) { k = turn + i % 3 * Math.PI * 2 / 3 - (i > 5 ? 0.34 : i > 2 ? 0.17 : 0) * gale; x.fillStyle = css(c, i > 5 ? 0.16 : i > 2 ? 0.34 : 1); for (j = 0.5; j <= q.r; j += 0.5) { var z = C * (j < q.r * 0.45 ? 1 : 0.62); x.fillRect(px + Math.cos(k) * j * C - z / 2, py + Math.sin(k) * j * C - z / 2, z, z); } }
        x.fillRect(px - C * 0.8, py - C * 0.8, C * 1.6, C * 1.6);
        if (night > 0.3) { k = calm ? 1 : clamp(Math.sin(t * 2.1) * 3); x.fillStyle = css([255, 84, 84], night * k); x.fillRect(px - C / 2, py - C * 1.6, C, C); x.fillStyle = css([255, 84, 84], night * k * 0.22); x.fillRect(px - C * 1.5, py - C * 2.6, C * 3, C * 3); }
      });
      /* palms: straight on a quiet day, streaming in a gale */
      if (place === 'both' && !G.s) {
        c = blend(blend(K.h3, hex('3c5a35'), tm > 0.5 ? 0.4 : 0.62), K.near, 0.3); x.fillStyle = css(c);
        [-0.7, -0.3, 0.05].forEach(function (q, n) {
          var gx = Math.round(G.at(q) / C), base = Math.round(G.h3[clamp(gx, 0, G.cols - 1)] / C) * C + C + cam * 0.13, tall = 10 + n * 2, bend = gale * (5 + (calm ? 0 : Math.sin(t * 3.1 + n * 2) + 0.6 * Math.sin(t * 7.3 + n))), dx;
          if (gx < 2 || gx > G.cols - 2) return;
          for (i = 0; i < tall; i++) { dx = Math.sin(i / tall * 1.6) * 1.2 + bend * Math.pow(i / tall, 2); x.fillRect(snap((gx + dx) * C), base - i * C, C, C + 0.3); }
          var tx = (gx + 1 + bend) * C, ty = base - tall * C + gale * C;
          FROND.forEach(function (e, m) {
            var ex = mix(e[0], 3 + Math.abs(e[0]) * 0.75, gale * 0.9), ey = mix(e[1], -2.4 + m * 0.55 + (calm ? 0 : Math.sin(t * 13 + m * 1.7) * 0.8), gale * 0.9), len = Math.ceil(Math.max(Math.abs(ex), Math.abs(ey)) * 1.3);
            for (i = 0; i <= len; i++) x.fillRect(snap(tx + ex * i / len * C), snap(ty + ey * i / len * C), C, C);
          });
          x.fillRect(snap(tx) - C, snap(ty) - C, C * 3, C * 2);
        });
      }
    }
    /* what a gale picks up along the way */
    var LOOSE = [['...rrr...', '..rrrrr..', '..kkkkk..', 'rrrrrrrrr'], ['wwwww', 'wsssw', 'wwwww', 'wssww', 'wwwww'], ['...m...', '.vvmvv.', 'vvvmvvv', '...s...', '...s...', '..ss...'], ['bb.b.bb', 'bbbbbbb', '..bbb..', '..bbb..', '..bbb..'], ['yy.yy', '.yyy.', '..y..', '..r..', '.r...', '..r..']];
    /* what's coming down, and what's blowing by */
    function weather(x, t, calm) {
      var i, j, k, px, py, white = blend(K.low, [255, 255, 255], tm > 0.5 ? 0.25 : 0.5), deep = G.bottom - G.top, wide = W + 420;
      var fall = function (n, speed, slant, draw) { for (i = 0; i < n; i++) { var v = 0.8 + rnd(i + 3) * 0.6; k = calm ? rnd(i + 5) : (t * v * speed + rnd(i + 5)) % 1; px = (rnd(i + 7) * wide + k * slant + wide * 2) % wide - 40; draw(px, G.top + k * deep, v, k); } };
      if (wx === 'storm') {
        /* one soft flash and one bolt, far apart */
        var beat = calm ? 0.02 : (t % 7.5) / 7.5, turn = calm ? 3 : Math.floor(t / 7.5);
        if (beat < 0.1) {
          k = 1 - beat / 0.1; px = mix(0.12, 0.94, rnd(turn + 70)) * W; if (!G.s && up < 0.5) px = G.at(rnd(turn + 70));
          if (!calm) { x.fillStyle = css([226, 232, 255], 0.2 * k * k); x.fillRect(0, 0, W, H); }
          py = G.top + G.bh * 0.17; var foot = G.far[clamp(Math.round(px / C), 0, G.cols - 1)] + cam * 0.08; x.fillStyle = css(tm > 0.5 ? [255, 250, 205] : [255, 214, 74], Math.min(1, k * 1.6));
          for (i = 0; py < foot && i < 200; i++) { j = Math.floor(i / 7) + turn * 31; px += (rnd(j) - 0.5) * C * 2.1; x.fillRect(px, py, C * (py < foot - deep * 0.2 ? 1.5 : 1), C + 0.4); if (i % 21 === 13) for (var b = 1; b < 9; b++) x.fillRect(px + b * C * (rnd(j) > 0.5 ? 0.9 : -0.9), py + b * C * 0.9, C * 0.8, C); py += C; }
        }
      }
      if (wx === 'rain' || wx === 'storm' || wx === 'drizzle') {
        var thin = wx === 'drizzle', heavy = wx === 'storm' ? 1.5 : thin ? 0.75 : 1, one = tm > 0.5 ? [170, 196, 240] : [70, 96, 146], slant = mix(-60, 380, gale), lean = slant / deep * 1.15;
        x.fillStyle = css(one, thin ? 0.38 : 0.52);
        fall(Math.round(W * deep / (G.s ? 1900 : 4300) * heavy), thin ? 0.75 : wx === 'storm' ? 1.45 : 1.15, slant, function (px, py, v) { var len = C * (thin ? 2.2 : 4.4 + v * 1.8) * (wx === 'storm' ? 1.25 : 1); for (j = 0; j < 3; j++) x.fillRect(px + lean * len * j / 3, py + len * j / 3, C * (thin ? 0.3 : 0.4), len / 3 + 0.4); });
        /* rings on the lake */
        for (i = 0; i < (G.s ? 9 : 22) * heavy; i++) { k = calm ? 0.5 : (t * 0.9 + rnd(i + 40)) % 1; var nth = calm ? 0 : Math.floor(t * 0.9 + rnd(i + 40)); px = G.at(rnd(i * 5 + nth)); py = G.wl + cam * 0.13 + C * (2 + rnd(i * 7 + nth) * 9); x.globalAlpha = (1 - k) * 0.6; x.fillStyle = css(white); x.fillRect(px - C * (1 + k * 2), py, C * (2 + k * 4), C * 0.5); x.globalAlpha = 1; }
      } else if (wx === 'snow') {
        x.fillStyle = css(tm > 0.5 ? [236, 241, 255] : [255, 255, 255], 0.95);
        fall(Math.round(W * deep / (G.s ? 1500 : 3000)), 0.13 + gale * 0.16, mix(26, 460, gale), function (px, py, v) { px += calm ? 0 : Math.sin(t * v * 1.4 + py * 0.02 + i) * 9; var z = C * (i % 5 ? 0.62 : 1.1); x.fillRect(px, py, z, z); });
      }
      if (gale > 0.08) {
        /* long strokes, some of them ending in a curl */
        var line = tm > 0.5 ? white : blend(white, [255, 255, 255], 0.6), n = Math.round((G.s ? 5 : 8) + (G.s ? 17 : 46) * gale), fast = 0.1 + gale * 0.42;
        for (i = 0; i < n; i++) {
          k = calm ? rnd(i + 5) : (t * fast * (0.7 + rnd(i) * 0.6) + rnd(i + 5)) % 1; px = k * (W + 500) - 260; py = G.top + (0.06 + 0.86 * rnd(i + 9 + (calm ? 0 : Math.floor(t * fast * (0.7 + rnd(i) * 0.6) + rnd(i + 5)) * 17))) * deep;
          var long = (50 + rnd(i) * 90) * (0.7 + gale) * (G.s ? 0.6 : 1), see = (tm > 0.5 ? 0.6 : 0.95) * Math.min(1, Math.sin(Math.PI * k) * 1.6);
          x.fillStyle = css(line, see); var wave = function (q) { return Math.sin(q * 0.028 + i + t * 2) * 5 * (0.4 + gale); };
          for (j = 0; j < long; j += C) x.fillRect(px + j, py + wave(j), C + 0.4, C * (j > long * 0.2 ? 0.75 : 0.4));
          if (i % 3 === 0) { var cr = (G.s ? 7 : 12) + rnd(i + 2) * 8, y0 = py + wave(long); for (j = 0; j < 26; j++) { var a = Math.PI / 2 - j * 0.23, rr = cr * (1 - j / 34); x.fillRect(px + long + Math.cos(a) * rr, y0 - cr + Math.sin(a) * rr, C * 0.75, C * 0.75); } }
        }
        /* leaves and grass, tumbling */
        var leafs = ['b9793f', '5f8a45', 'd0a03c', '8a5a34'];
        for (i = 0; i < (G.s ? 8 : 14) + (G.s ? 26 : 86) * gale; i++) {
          k = calm ? rnd(i + 25) : (t * (0.08 + gale * 0.3) * (0.7 + rnd(i + 1) * 0.7) + rnd(i + 25)) % 1; px = k * (W + 120) - 60; py = G.top + deep * (0.25 + 0.72 * rnd(i + 29)) + Math.sin(k * 26 + i) * (10 + 22 * gale) - k * 40 * gale;
          x.fillStyle = css(blend(hex(leafs[i % 4]), K.h3, tm > 0.5 ? 0.3 : 0.12)); j = calm ? 1 : Math.sin(t * 9 + i * 1.7); x.fillRect(px, py, C * (0.6 + Math.abs(j) * 1.1), C * (1.5 - Math.abs(j) * 0.8));
        }
        /* and now and then somebody's hat */
        if (gale > 0.55) { var C3 = tints(), z = G.unit * (G.s ? 1.1 : 1.5); for (i = 0; i < 2; i++) {
          k = calm ? 0.3 + i * 0.36 : (t / 5.2 + i * 0.53) % 1; var art = LOOSE[(calm ? i : Math.floor(t / 5.2 + i * 0.53) * 2 + i) % LOOSE.length]; k = k / 0.62; if (k > 1) continue;
          x.save(); x.translate(k * (W + 160) - 80, G.top + deep * (0.5 + 0.2 * i) - Math.abs(Math.sin(k * 8 + i)) * deep * 0.22 - k * deep * 0.12); x.rotate(k * 11 * (i ? 1 : 1.4)); art.forEach(function (row, y) { for (j = 0; j < row.length; j++) if (row[j] !== '.') { x.fillStyle = css(C3[row[j]]); x.fillRect((j - row.length / 2) * z, (y - art.length / 2) * z, z + 0.3, z + 0.3); } }); x.restore();
        } }
      }
    }
    function draw() {
      var x = L.live.x, r = G.r, calm = still(), t = calm ? 0 : clock; if (!K) return;
      drift();
      x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H);
      var u = G.unit * mix(1, 1.35, up), big = mix(1, 1.4, up);

      /* the monk and his cushion, on top of the near hill */
      var bx = G.px, mx = Math.round(G.mx - 6.5 * bx), my = Math.round((G.gy + cam * NEAR - 13 * bx)), lift = calm ? 0 : -0.45 * (1 - Math.cos(2 * Math.PI * t / 7)) * bx;
      var bar = function (list, c) { if (part === 1) return; x.fillStyle = css(c); list.forEach(function (q) { x.fillRect(mx + q[0] * bx, my + q[1] * bx + lift, q[2] * bx, bx + 0.4); }); };
      var X = window.SkyDays, F = X && fest && !opt.act ? X.FEST[fest] : null, C2 = F ? tints() : null, E = F ? kit(x, mx, my, bx, lift, t, C2, function (c, a, q, w, h, up) { x.fillStyle = css(typeof c === 'string' ? C2[c] : c); x.fillRect(mx + a * bx, my + q * bx + (up ? lift : 0), w * bx + 0.3, h * bx + 0.3); }) : null;
      if (!opt.act) behind(x, t, calm);
      if (F && F.back) F.back(E);
      if (F && F.front && !own && doing !== 'traffic' && doing !== 'trip') F.front(E);
      him.x = G.mx; him.y = my; him.far = false; him.ride = null;
      if (own) monk('', x, mx, my, bx, lift, t, bar);
      else if (my < H + 40) {
        /* from one thing to the next he ducks down and comes up again */
        var turn = calm || !was ? 1 : clamp((clock - since) / 0.7), who = turn < 0.5 ? was : doing, tall = turn >= 1 ? 1 : ease(Math.abs(turn - 0.5) * 2), foot = my + 13 * bx;
        x.save(); if (tall < 1) { x.translate(0, foot); x.scale(1, Math.max(0.02, tall)); x.translate(0, -foot); }
        if (gale > 0.1 && !/^(traffic|trip|run|sleep|phone|lazy)$/.test(who)) { x.translate(0, foot); x.transform(1, 0, -gale * (0.15 + (calm ? 0 : 0.035 * Math.sin(t * 4.3) + 0.02 * Math.sin(t * 9))), 1, 0, 0); x.translate(0, -foot); }
        var w = clock - waved;
        if (calm || turn < 1 || w >= WAVE || !WAVES.test(who)) monk(who, x, mx, my, bx, lift, t, bar);
        else {
          /* he turns on the spot: thin, then wide again with his face to you. What he was busy with stays where it is */
          var k = Math.min(w, WAVE - w) / 0.15, things = function () { if (who === 'photo' || who === 'workout') return; part = 1; monk(who, x, mx, my, bx, lift, t, bar); part = 0; };
          var body = function () { var cx = mx + 6.5 * bx; x.save(); x.translate(cx, 0); x.scale(Math.max(0.06, Math.abs(1 - Math.min(k, 2))), 1); x.translate(-cx, 0); if (k < 1) { part = 2; monk(who, x, mx, my, bx, lift, t, bar); part = 0; } else monk('wave', x, mx, my, bx, lift, t, bar); x.restore(); };
          if (who === 'desk') { things(); body(); } else { body(); things(); }
        }
        x.restore();
      }
      if (opt.act) return;
      weather(x, t, calm);
      /* lines between the stars of one number, only while both are in place */
      if (night > 0) {
        var of = {}; stars.forEach(function (s) { if (s.job === 'dot' && s.a > 0) of[s.dot.id] = s; });
        x.lineWidth = tm > 0.5 ? 1 : 1.4; x.strokeStyle = css(K.star, 0.4);
        J.forEach(function (j) { var a = of[j[0]], b = of[j[1]]; if (!a || !b) return; var s = Math.hypot(a.x - a.tx, a.y - a.ty) + Math.hypot(b.x - b.tx, b.y - b.ty); if (s > 14) return; x.globalAlpha = Math.min(a.a, b.a) * (1 - s / 14); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); });
        x.globalAlpha = 1;
        stars.forEach(function (s) {
          if (s.a <= 0.01) return;
          var tw = calm ? 1 : 0.86 + 0.14 * Math.sin(t * (1 + rnd(s.id) * 1.4) + s.id * 2.1), z = (s.id % 4 ? 4 : 5) * clamp(G.unit / 2.2, 0.8, 1.2) * big, v = Math.hypot(s.vx, s.vy), c = s.job === 'dot' && s.colon ? (tm > 0.5 ? [250, 179, 135] : [171, 66, 5]) : K.star;
          if (v > 40) { x.strokeStyle = css(c, 0.5 * s.a); x.lineWidth = 2; x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x - s.vx * 0.09, s.y - s.vy * 0.09); x.stroke(); }
          x.fillStyle = css(c, 0.16 * s.a * tw); x.fillRect(s.x - z * 1.25, s.y - z * 1.25, z * 2.5, z * 2.5);
          x.fillStyle = css(c, s.a * tw); x.fillRect(s.x - z / 2, s.y - z / 2, z, z);
        });
      }
      birds.forEach(function (b) {
        if (b.x > W + 20 || b.y > H + 20) return;
        var v = Math.hypot(b.vx, b.vy), art, dx = 0, dy = 0, sit = b.job === 'seat' && Math.abs(b.y - b.ty) < 3 && v < 30, z = b.job === 'dot' ? u : G.unit;
        if (sit) { art = night > 0.6 ? NAP : SIT; z *= 1.15; if (!calm && night < 0.6 && ((t * 0.7 + rnd(b.id) * 9) % 9) < 0.24) dy = -2; }
        else {
          /* holding still in the air: a slow sway, and now and then a wingbeat that passes through the flock */
          var calmAir = v < 26 && gale < 0.4, wave = (t * 0.16 - b.x * 0.0011 - b.y * 0.0006 + 9) % 1, beat = calmAir ? (wave < 0.16 ? Math.floor(wave / 0.02) % 4 : 1) : Math.floor(t * (7 + b.id % 3) + b.id) % 4;
          art = WING[calm ? 1 : beat === 3 ? 1 : beat];
          if (!calm) { dx = Math.sin(t * 0.8 + b.y * 0.03 + b.id) * 0.8; dy = Math.sin(t * 1.15 + b.x * 0.02) * 1.6; if (gale) { var flag = b.job === 'dot' ? G.sp * 0.36 * gale : 0; dx += flag * (0.5 + Math.sin(t * 5.2 - b.x * 0.016)); dy += flag * 0.8 * Math.sin(t * 6.1 - b.x * 0.021 + 1); } }
        }
        x.fillStyle = css(b.job === 'dot' && b.colon ? (tm > 0.5 ? [255, 200, 160] : [171, 66, 5]) : b.job === 'seat' ? blend(K.ink, K.near, tm > 0.5 ? 0.1 : 0) : K.ink);
        var flip = sit && b.id % 2, n = art[0].length;
        for (var j = 0; j < art.length; j++) for (var i = 0; i < n; i++) if (art[j][flip ? n - 1 - i : i] === '#') x.fillRect(b.x + dx + (i - n / 2) * z, b.y + dy + (j - (sit ? 0.4 : 1.4)) * z, z + 0.25, z + 0.25);
      });
    }

    /* ---- clouds: drawn once for each hour and each weather, then they drift behind the hills. Fog drifts in front of the bridge ---- */
    /* how many high up, how many low over the hills, how big, how fast, how dark */
    var AIR = { clear: [0, 2, 0.7, 2.5, 0], some: [5, 3, 1.3, 4, 0.14], clouds: [13, 4, 1.8, 4, 0.6], drizzle: [12, 4, 1.7, 5, 0.7], rain: [13, 4, 1.8, 7, 0.9], storm: [14, 4, 1.9, 10, 1.08], fog: [8, 3, 1.5, 3, 0.45], snow: [11, 4, 1.7, 3, 0.42] };
    var WORDS = { clear: 'sunny', some: 'partly cloudy', clouds: 'cloudy', drizzle: 'drizzly', rain: 'rainy', storm: 'stormy', fog: 'foggy', snow: 'snowy' }, told = false, whose = 'The Bay Area';
    /* before the first picture is drawn, the clock says whether it's night */
    var words = function () { var d = new Date(), q = sun(d), m = d.getHours() * 60 + d.getMinutes(), dark = K ? night > 0.5 : m < q.rise || m > q.set; return (wx === 'clear' && dark ? 'clear' : WORDS[wx]) + (gale >= 0.66 ? ' and very windy' : gale >= 0.25 ? ' and windy' : ''); };
    var puffs = [], banks = [], airKey = '', seen0 = null;
    function sprite(w, h, dot) {
      var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
      var im = x.createImageData(w, h), b = new Uint32Array(im.data.buffer);
      for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var q = dot(i, h - 1 - j, BAYER[(j & 3) * 4 + (i & 3)]); if (q) b[j * w + i] = q; }
      x.putImageData(im, 0, 0); return c;
    }
    function clouds() {
      var A = AIR[wx], dark = tm, deep = A[4], i, wet = wx === 'rain' || wx === 'storm';
      /* lit from above, gray underneath; the hour's own colors run through both */
      var lite = blend(blend(K.low, [255, 255, 255], 0.86 - deep * 0.42), blend(K.mid, [170, 180, 214], 0.3 + deep * 0.12), dark);
      var foot = blend(blend(K.mid, wet ? [92, 102, 126] : [124, 134, 158], 0.26 + deep * 0.5), blend(K.top, [104, 112, 146], 0.24 + deep * 0.22), dark);
      var tone = [0, 0.34, 0.68, 1].map(function (v) { return u32(blend(foot, lite, v)); });
      puffs = [];
      for (i = 0; i < 7; i++) puffs.push((function (seed) {
        var w = Math.round((36 + rnd(seed) * 26) * A[2] * (G.s ? 0.95 : 1)), h = Math.round(w * (deep > 0.4 ? 0.34 : 0.4)), heads = [], tip = 0.34 + rnd(seed + 5) * 0.32;
        for (var n = 0; n < 8; n++) { var q = 0.09 + 0.82 * (n + rnd(seed + n * 3) * 0.8) / 7.8, off = (q - tip) / (q < tip ? tip : 1 - tip), r = h * (0.17 + 0.43 * Math.pow(1 - off * off, 1.4) * (0.62 + 0.38 * rnd(seed + n * 7 + 1))); r = Math.min(r, q * w, (1 - q) * w); heads.push([q * w, Math.max(0, r * 0.95 - h * 0.13), r]); }
        return sprite(w, h, function (x, y, bay) {
          var v = -1; heads.forEach(function (o) { var dx = (x - o[0]) / o[2], dy = (y - o[1]) / o[2]; if (dx * dx + dy * dy <= 1) v = Math.max(v, 0.46 + dy * 0.5 - dx * 0.16); });
          if (v < 0 && y < h * 0.16 && x > w * 0.04 + y * y * 0.7 && x < w * 0.96 - y * y * 0.7) v = 0.1 + y / h;
          if (v < 0 || (y === 0 && (x & 1))) return 0;
          v = clamp(v * (0.72 + 0.4 * y / h)) * 3; var at = Math.floor(v); return tone[Math.min(3, at + (v - at > bay ? 1 : 0))];
        });
      })(i * 41 + 700));
      banks = [];
      if (wx === 'fog') {
        var c1 = blend(blend(K.low, [255, 255, 255], 0.62), blend(K.mid, [150, 160, 196], 0.34), dark);
        for (i = 0; i < 4; i++) banks.push((function (seed) {
          var w = Math.round((G.s ? 90 : 120) + rnd(seed) * 50), h = G.s ? 15 : 19;
          return sprite(w, h, function (x, y, bay) {
            var side = Math.min(1, Math.min(x, w - x) / (w * 0.3)), mid = h * 0.42, up = (h * 0.36 + bump(x / 13, seed) * h * 0.2 + bump(x / 5, seed + 9) * h * 0.08) * side, d = y > mid ? (y - mid) / up : (mid - y) / (h * 0.42 * side);
            return d < 1 && (1 - d) * 1.9 > bay ? u32(c1, 226) : 0;
          });
        })(i * 53 + 900));
      }
      airKey = '';
    }
    function drift() {
      if (!L.air || !puffs.length) return;
      var A = AIR[wx], go = blown, k = [Math.round(go), Math.round(cam), W, H, wx, gale > 0.25].join(); if (k === airKey) return; airKey = k;
      if (seen0 === null) { var d = new Date(); seen0 = (d.getHours() * 60 + d.getMinutes()) * 23; }
      var h = Math.ceil(G.gy + H * 0.04), c = L.air.c, x = L.air.x, few = G.s ? 0.7 : 1, off = G.s ? 250 : 420, i, n, w, s, span, px, py;
      if (c.width !== W || c.height !== h) { c.width = W; c.height = h; size(c, W, h); } else x.clearRect(0, 0, W, h);
      x.imageSmoothingEnabled = false;
      var row = function (n, seed, fast, y0, y1, z) {
        span = W + off; for (i = 0; i < n; i++) {
          s = puffs[(i * 3 + seed) % puffs.length]; w = s.width * C * z; px = ((i + rnd(i + seed) * 0.6) * span / n + seen0 * fast + go * fast) % span - off + 20;
          py = G.top + G.bh * mix(y0, y1, rnd(i * 5 + seed + 1)) + cam * (y0 > 0.4 ? 0.06 : 0.04); x.drawImage(s, Math.round(px), Math.round(py - s.height * C * z), w, s.height * C * z);
        }
      };
      row(Math.max(1, Math.round(A[1] * few)), 31, 0.5, 0.66, 0.73, 0.5);
      n = Math.round((A[0] + (gale > 0.25 && A[0] < 6 ? 4 : 0)) * few); if (n > 6) { row(n >> 1, 61, 0.7, 0.03, 0.09, 1); row(n - (n >> 1), 11, 1, 0.12, 0.2, 1); } else row(n, 11, 1, 0.07, 0.18, 1);
      c = L.mist.c; c.style.display = banks.length ? '' : 'none'; if (!banks.length) return;
      h = Math.ceil(G.gy + H * 0.2); x = L.mist.x; if (c.width !== W || c.height !== h) { c.width = W; c.height = h; size(c, W, h); } else x.clearRect(0, 0, W, h);
      x.imageSmoothingEnabled = false; span = W + 700; n = G.s ? 4 : 7;
      for (i = 0; i < n; i++) { s = banks[i % banks.length]; px = ((i + rnd(i + 90) * 0.5) * span / n + go * (i % 2 ? 2.2 : 1.4)) % span - 680; py = G.wl - G.u * (i % 2 ? 0.035 : -0.012) + cam * 0.13; x.drawImage(s, Math.round(px), Math.round(py - s.height * C * 0.55), s.width * C, s.height * C); }
    }
    /* ---- the clock ---- */
    function tick(force) {
      var d = given === null ? new Date() : (function () { var n = new Date(); n.setHours(0, 0, 0, 0); n.setMinutes(Math.floor(given)); return n; })();
      var m = given === null ? d.getHours() * 60 + d.getMinutes() : clamp(given, 0, 1439.99), shown = Math.floor(m / step) * step;
      sun_ = sun(d); fest = festSet !== undefined ? festSet : window.SkyDays ? window.SkyDays.fest(d, india) : null; var now2 = Array.isArray(opt.act) ? opt.act[Math.floor(clock / 9) % opt.act.length] : own ? 'race' : opt.act || plan(m, d);
      if (now2 !== doing) { was = doing; doing = now2; since = clock; busy = clock + 1.2; dirty = true; if (opt.doing) opt.doing(doing, says(doing)); }
      if (opt.fest && api.hi !== fest) { api.hi = fest; opt.fest(fest, fest && window.SkyDays.FEST[fest].hi); }
      var is = m >= sun_.rise && m < sun_.set; if (opt.day && api.day !== is) { api.day = is; opt.day(is); }
      var k = shown + '|' + place + wx + fest + W + '|' + H; if (!force && k === key && drawn === m) return;
      var other = k !== key; key = k; drawn = m; paint(d, m);
      if (opt.act) { stage.setAttribute('aria-label', 'The monk is ' + says(doing) + '.'); dirty = true; return; }
      if (!own && (other || (night > 0 && night < 1))) {
        D = dots(Math.floor(shown / 60), shown % 60);
        /* the first minute of a new year belongs to the year */
        if (fest === 'newyear' && shown === 0) D = word(String(d.getMonth() ? d.getFullYear() + 1 : d.getFullYear()));
        deal();
        stage.setAttribute('aria-label', (night > 0.5 ? 'Stars' : 'Birds') + ' in the sky show the time. ' + (AIR[wx] && told ? whose + ' is ' + words() + '. ' : '') + 'The monk is ' + says(doing) + '. ' + (fest ? window.SkyDays.FEST[fest].hi + '. ' : '') + new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(shown / 60), shown % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
      }
      dirty = true;
    }
    function look() {
      if (opt.act) return;
      var max = mid.scrollHeight - mid.clientHeight, c = G.s ? -Math.min(mid.scrollTop, H * 0.9) : max - mid.scrollTop;
      if (c !== cam) { cam = c; up = G.s ? 0 : ease(cam / Math.max(1, max * 0.96)); slide(); busy = clock + 1.2; dirty = true; }
    }
    var lastTick = 0, nap = 0;
    function frame(now) {
      raf = 0; if (document.hidden || !W) return;                                    /* not measured yet: start() calls again */
      var gap = Math.max(0, Math.min((now - last) / 1000, 0.05)), calm = still(), rest = calm && !own;
      if (now - lastTick > 250) { lastTick = now; tick(); }
      if (tm !== tmTo) { tm = calm ? tmTo : tmTo > tm ? Math.min(tmTo, tm + gap / 0.7) : Math.max(tmTo, tm - gap / 0.7); tick(true); }
      look();
      /* sixty a second while something travels, thirty while it only breathes */
      if (rest ? dirty : own || clock < busy || now - last > 30) {
        clock += rest ? 0 : gap; last = now;
        if (!calm) { blown = (blown + gap * (AIR[wx][3] + gale * gale * 95)) % 1e6; spin += gap * (0.35 + gale * 6.5); }
        var v = 0, n = Math.max(1, Math.ceil(gap / 0.017)); for (var i = 0; i < n; i++) v = move(gap / n);
        if (v > 30) busy = clock + 0.4;
        if (own) own.step(gap);
        draw(); dirty = false; if (api.each) api.each();
      }
      if (!rest || own) return wake();
      clearTimeout(nap); nap = setTimeout(wake, 200);                                                       /* standing still: only the minute is watched */
    }
    function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

    function start() {
      if (!measure()) return;
      /* they come in from behind the hills */
      birds.forEach(function (b) { b.x = W + 60 + rnd(b.id) * 260; b.y = G.gy - 60 - rnd(b.id + 9) * 180; });
      cam = 0; key = ''; tick(true); look(); wake();
    }
    var again; new ResizeObserver(function () { clearTimeout(again); again = setTimeout(function () { var first = !K; if (first) return start(); if (measure()) { key = ''; tick(true); dirty = true; wake(); } }, K ? 90 : 0); }).observe(stage);
    if (mid) mid.addEventListener('scroll', function () { if (!still()) return; look(); dirty = true; wake(); }, { passive: true });
    window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !own) { var b = stage.getBoundingClientRect(); ptr.x = e.clientX - b.left; ptr.y = e.clientY - b.top; ptr.t = clock; } }, { passive: true });
    window.addEventListener('pointerdown', function (e) { if (own) return; var b = stage.getBoundingClientRect(); ptr.x = e.clientX - b.left; ptr.y = e.clientY - b.top; ptr.t = clock; if (e.pointerType !== 'mouse') setTimeout(function () { ptr.x = -999; }, 350); }, { passive: true });
    root.addEventListener('pointerleave', function () { ptr.x = -999; });
    document.addEventListener('visibilitychange', function () { last = performance.now(); wake(); });
    os.addEventListener && os.addEventListener('change', function () { dirty = true; wake(); });

    var api = {
      day: null,
      theme: function (name) { tmTo = name === 'light' ? 0 : 1; if (!K) tm = tmTo; dirty = true; wake(); },
      at: function (m, s) { given = m; step = s || 1; if (K) { lastTick = 0; dirty = true; wake(); } },
      place: function (n) { if (n) { place = n; if (K && measure()) { key = ''; tick(true); dirty = true; busy = clock + 1; wake(); } } return place; },
      does: function (m) { return plan(m, new Date()); },
      /* for the preview: an outing, a holiday (null: none, undefined: today's), the weather */
      trip: function (n) { trip = n; lastTick = 0; key = ''; dirty = true; wake(); },
      fest: function (n) { festSet = n; lastTick = 0; key = ''; dirty = true; wake(); },
      today: function () { return fest; },
      weather: function (n, w, name) {
        if (n) told = true; if (name) whose = name; w = typeof w === 'number' ? clamp(w) : gale;
        if (n && AIR.hasOwnProperty(n) && (n !== wx || w !== gale)) { wx = n; gale = w; key = ''; if (K) tick(true); dirty = true; busy = clock + 1; wake(); }
        return wx;
      },
      words: words,
      day_: function (n) { dow = n; lastTick = 0; key = ''; dirty = true; wake(); },
      hold: function (v) { held = v; dirty = true; busy = clock + 3; last = performance.now(); wake(); },
      sun: function () { return sun(new Date()); },
      /* writing and projects: which one the visitor is on, and its color */
      pick: function (i, c) { if (picked.i === i && picked.c === c) return; picked = { i: i, c: c, since: clock }; busy = clock + 1; dirty = true; wake(); },
      /* for monk.js: where he is (his middle and the top of his head), what he's doing, and the room around him */
      him: function () { return !K ? null : { x: him.x, y: him.y, b: G.px, w: W, h: H, left: G.left, top: G.top, bottom: G.bottom, small: G.s, doing: doing, says: says(doing), far: him.far && !still(), still: still(), ride: him.ride, weather: wx, wind: gale, night: night, fest: fest, pick: picked.i }; },
      /* where the hill is under a place on the screen: for dog.js, who sits on it */
      ground: function (px) { return G.near[clamp(Math.round(px / C), 0, G.cols - 1)] + (opt.act ? 0 : cam * NEAR); },
      each: null,
      /* true if he can just now */
      wave: function () { if (own || !K || still() || clock - waved < WAVE || !WAVES.test(doing) || clock - since < 1) return false; waved = clock; busy = clock + WAVE + 0.3; dirty = true; wake(); return true; },
      /* for run.js: draw(E) and step(seconds) in his place, until it's given null */
      own: function (o) { own = o; lastTick = 0; key = ''; if (K) tick(true); dirty = true; busy = clock + 2; last = performance.now(); wake(); },
      /* other numbers for the birds or the stars to hold */
      spell: function (s, words) { if (!own) return; D = figures(s); deal(); if (words) stage.setAttribute('aria-label', words); },
      scatter: function () { if (!still()) birds.forEach(function (b) { if (b.job === 'away') return; b.shy = clock + 0.5 + rnd(b.id) * 0.5; b.fx = b.id % 2 ? 1 : -1; b.vx += b.fx * 220; b.vy -= 200; }); },
      _: { frame: frame, L: L, get K() { return K; }, get G() { return G; }, start: start, get night() { return night; }, get cam() { return cam; }, get birds() { return birds; }, ptr: ptr, get clock() { return clock; } }
    };
    return api;
  };
})();
