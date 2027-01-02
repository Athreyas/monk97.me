/* monk97.me — the frame, the prompt, the keys.
 *
 * All of this is enhancement. With JS off every page is complete and every
 * link still works; the prompt, the theme button and the help are not shown.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var me = document.currentScript;
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var mid  = $('#mid');                       /* the part that scrolls */
  var info = (document.body && document.body.dataset) || {};
  var here = info.page || '', kind = info.kind || 'page';
  var wide = window.matchMedia('(min-width:900px)');
  var os   = window.matchMedia('(prefers-reduced-motion: reduce)');
  var calm = function () { return os.matches || root.getAttribute('data-motion') === 'reduced'; };
  var EASE = 'cubic-bezier(0.215,0.61,0.355,1)';
  var move = function (el, frames, ms) { if (el && el.animate && !calm()) el.animate(frames, { duration: ms, easing: EASE }); };
  var make = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  var toTop = function () { if (mid) mid.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); };
  var remember = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };
  var recall = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };

  /* The five pages, in the order of the tabs, the keys 1 to 5 and `ls`. */
  var PAGES = [
    ['home',     '/',          'the front page'],
    ['resume',   '/resume',    'the long version'],
    ['lab',      '/lab',       'live service health'],
    ['writing',  '/writing/',  'the home lab, rebuilt, as a series, and selected work'],
    ['projects', '/projects/', 'things built on the side']
  ];

  /* ── theme ─────────────────────────────────────────────────────── */

  var themeBtn = $('.theme');
  var themeVal = $('.theme__val');
  var renderTheme = function () {
    if (!themeBtn || !window.__theme) return;
    var mode = window.__theme.get();
    if (themeVal) themeVal.textContent = mode;
    themeBtn.setAttribute('aria-label', 'Color theme: ' + mode + '. Activate to change.');
  };
  if (themeBtn && window.__theme) {
    renderTheme();
    themeBtn.addEventListener('click', function () { window.__theme.next(); renderTheme(); });
    /* going back shows the page as it was left, and the theme may have been changed since */
    window.addEventListener('pageshow', function (e) { if (e.persisted) { window.__theme.apply(); renderTheme(); } });
  }

  /* ── the typed line ────────────────────────────────────────────── */

  var typed = $('#term-text');
  if (typed && window.PHRASES && window.PHRASES.length > 1) {
    var P = window.PHRASES;
    var idx = 0, n = P[0].length, erasing = true;
    var type = function () {
      if (calm()) {
        if (typed.textContent !== P[0]) { typed.textContent = P[0]; idx = 0; n = P[0].length; erasing = true; }
        return setTimeout(type, 600);
      }
      if (document.hidden) return setTimeout(type, 600);
      if (erasing) {
        typed.textContent = P[idx].slice(0, --n);
        if (n) return setTimeout(type, 28);
        erasing = false; idx = (idx + 1) % P.length;
        return setTimeout(type, 400);
      }
      typed.textContent = P[idx].slice(0, ++n);
      if (n < P[idx].length) return setTimeout(type, 55);
      erasing = true;
      setTimeout(type, 2400);
    };
    setTimeout(type, 2400);
  }

  /* ── the home page: lines come in, and push the rest up ────────── */

  /* On a phone they don't all fit, so there the page opens at the name, and
   * follows the prompt down only once it has answered something. */
  var lines = $('[data-lines]'), tall = 0, high = 0, asked = false;
  var small = window.matchMedia ? window.matchMedia('(max-width: 899px)') : { matches: false };
  var rise = function () {
    if (!lines) return;
    if (small.matches && !asked) {
      var up = high - lines.offsetTop;
      if (tall && up > 0) move(lines, [{ transform: 'translateY(' + up + 'px)' }, { transform: 'none' }], 200);
      tall = lines.offsetHeight; high = lines.offsetTop;
      return;
    }
    var h = lines.offsetHeight, by = Math.min(h - tall, mid.clientHeight);
    if (tall && by > 0) move(lines, [{ transform: 'translateY(' + by + 'px)' }, { transform: 'none' }], 200);
    tall = h;
    mid.scrollTo({ top: mid.scrollHeight, behavior: 'instant' });
  };
  if (lines) {
    var steps = [];
    Array.prototype.forEach.call(lines.children, function (e) {
      if (e.matches('.say')) steps = steps.concat(Array.prototype.slice.call(e.children));
      else steps.push(e);
    });
    var again = calm() || recall('monk97:seen');       /* once a visit is enough */
    if (!again) steps.forEach(function (e, i) { e.hidden = i > 0; });
    lines.parentNode.classList.add('ready');
    rise();
    if (!again) {
      var next = function (i) {
        if (i >= steps.length) return remember('monk97:seen', '1');
        steps[i].hidden = false; rise();
        setTimeout(next, 170, i + 1);
      };
      setTimeout(next, 420, 1);
    }
    window.addEventListener('resize', function () {
      if (!small.matches || !asked || document.activeElement === input) rise();
    }, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rise);
  }

  /* ── the prompt ────────────────────────────────────────────────── */
  /* Opens on "/" — the same key that opens search almost everywhere,
   * so it is guessable without being announced. */

  var HISTORY = [];
  var histPos = 0;

  var con = $('.console');
  var input = con && $('.console__in', con);
  var out   = con && ($('.console__out', con) || $('.console__out'));
  var atHome = !!lines;                       /* there the prompt is part of the page, not a panel */

  var openConsole = function () {
    if (!con) return;
    if (atHome) return input.focus();
    con.classList.add('is-open');
    con.setAttribute('aria-hidden', 'false');
    con.inert = false;
    move($('.console__inner', con), [{ transform: 'translateY(14px) scale(.985)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300);
    input.focus();
  };
  var closeConsole = function () {
    if (!con) return;
    if (atHome) { input.value = ''; return input.blur(); }
    con.classList.remove('is-open');
    con.setAttribute('aria-hidden', 'true');
    con.inert = true;
    input.value = '';
    input.blur();
  };
  var print = function (html) {
    out.innerHTML += (out.innerHTML ? '\n' : '') + html;
    out.scrollTop = out.scrollHeight;
    if (atHome) { asked = true; rise(); }
  };
  var esc = function (s) {
    return String(s).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; });
  };

  /* Where things are, in one place. Commands read these rather than the
   * page's markup, so every page answers the same way — most pages carry
   * none of these links. */
  var LINKS = {
    github:   'https://github.com/athreyas',
    linkedin: 'https://www.linkedin.com/in/athreyas/',
    email:    'mailto:hey@monk97.me',
    source:   'https://github.com/Athreyas/monk97.me'
  };
  var norm = function (p) { return p.replace(/(index)?\.html$/, '').replace(/\/$/, '') || '/'; };
  var isHere = function (path) { return norm(location.pathname) === norm(path); };
  /* 1 to 5 are the pages, as the keys are; work is part of writing now */
  var named = function (w) { return /^[1-5]$/.test(w) ? PAGES[w - 1][0] : w === 'work' ? 'writing' : w; };
  var page = function (name) {
    for (var i = 0; i < PAGES.length; i++) if (PAGES[i][0] === name) return PAGES[i];
    return null;
  };
  var goTo = function (name) {
    var p = page(name);
    if (isHere(p[1])) { toTop(); return print('you are looking at it.'); }
    print('opening ' + name + '…');
    setTimeout(function () { location.href = p[1]; }, 350);
  };

  var openLink = function (which) {
    print('→ ' + which);
    if (which === 'email') location.href = LINKS.email;
    else window.open(LINKS[which], '_blank', 'noopener');
  };

  /* reach: a letter that opens over the page (reach.js), fetched the first time somebody wants it */
  var letter = null, coming = null;
  var reach = function (text, button) {
    if (letter) return letter.open(text, button);
    var src = me && me.getAttribute('data-src');
    if (!src) return print('message: not on this page.');
    if (!coming) coming = new Promise(function (ok, no) {
      var s = make('script'); s.src = src; s.onload = ok; s.onerror = function () { coming = null; s.remove(); no(); };
      document.head.appendChild(s);
    });
    coming.then(function () { letter = letter || window.Reach(); letter.open(text, button); },
      function () { print('the letter paper didn\'t load. `linkedin` always works.'); openConsole(); });
  };

  var BOOTED = Date.now();

  var MAN = {
    ls:       'ls — the pages on this site; the one you are on is starred. Their numbers, 1 to 5, open them too.',
    cd:       'cd <page> — go to one. `cd` alone goes to the top of this one.',
    whoami:   'whoami — what your browser volunteered about you. Not much.',
    home:     'home — back to the front page.',
    writing:  'writing — the home lab, rebuilt, as a series, and selected work.',
    projects: 'projects — things built on the side.',
    resume:   'resume — the long version, on its own page.',
    github:   'github — opens the profile in a new tab.',
    linkedin: 'linkedin — opens the profile in a new tab.',
    email:    'email — opens your mail client.',
    theme:    'theme [auto|light|dark] — no argument cycles.',
    settings: 'settings [name] [value] — theme and motion. No argument lists them; `settings reset` clears.',
    lab:      'lab — live service health for the home lab.',
    neofetch: 'neofetch — the obligatory one.',
    uptime:   'uptime — how long this tab has been open, and how long the domain has.',
    source:   'source — this site is static files. Go and read them.',
    echo:     'echo <words> — says them back. That is the whole feature.',
    history:  'history — what you have typed. Up and down arrows work too.',
    man:      'man <command> — you are doing it.',
    weather:  'weather — conditions where you are. Geolocated from your IP by geojs, read from Open-Meteo; nothing is stored.',
    fortune:  'fortune — a dry line, chosen at random.',
    whois:    'whois — the registration facts, such as they are.',
    reach:    'reach [words] — a short message to me, from right here. Leave an email address and I can write back. `message` does the same.',
    message:  'message [words] — the same as `reach`.',
    contact:  'contact — the fastest way to reach a human here.',
    hire:     'hire — contact, with the subtext made text.',
    ask:      'ask <question> — not wired up yet. It will be.',
    cowsay:   'cowsay <words> — a cow says them. Load-bearing.',
    tree:     'tree — what is actually on this domain.',
    ping:     'ping — times a real round trip to this page.',
    monk:     'monk — he says something. Clicking him does the same.',
    run:      'run — the uptime run. Pagers come along the hill, he jumps, and the sky counts how long he stays up.',
    sudo:     'sudo — no.'
  };

  /* Rotating, deliberately dry. Nothing here needs a setup. */
  var FORTUNES = [
    'it works on my machine, and my machine is in the next room.',
    'every system is temporary. some are just temporary for longer.',
    'the documentation was written by someone who had already solved it.',
    'there are two hard problems, and the third is off-by-one.',
    'a backup you have never restored is a rumour.',
    'the outage is never in the part you rewrote.',
    'nothing is as permanent as a temporary fix that works.'
  ];

  var allNames = function () {
    var X = window.__extraCommands || {};
    var names = Object.keys(COMMANDS);
    Object.keys(X).forEach(function (k) {
      if (k.indexOf('__') !== 0 && typeof X[k] === 'function' && names.indexOf(k) < 0) names.push(k);
    });
    return names.sort();
  };

  var COMMANDS = {
    help: function () {
      print('  ' + allNames().join('  '));
      print('  <span class="console__dim">`man &lt;command&gt;` for detail · ↑ ↓ for history · tab completes</span>');
    },
    ls: function () {
      print(PAGES.map(function (p) { return isHere(p[1]) ? p[0] + '*' : p[0]; }).join('  '));
      print('  <span class="console__dim">`cd &lt;page&gt;` to go · * is where you are</span>');
    },
    cd: function (arg) {
      if (!arg || arg === '.') { toTop(); return print('→ top'); }
      var name = String(arg).toLowerCase().replace(/^[~\/.]+|\/+$/g, '') || 'home';
      name = named(name);
      if (!page(name)) return print('cd: no page named ' + esc(arg) + '. try `ls`.');
      goTo(name);
    },
    pwd: function () { print(location.hostname + location.pathname); },
    whoami: function () {
      print('you, mostly. only what your browser volunteered:');
      print('  ' + (navigator.language || '??') + ' · ' +
            Intl.DateTimeFormat().resolvedOptions().timeZone +
            ' · theme=' + (window.__theme ? window.__theme.get() : '?'));
    },
    date: function () { print(new Date().toString()); },
    uptime: function () {
      var secs = Math.round((Date.now() - BOOTED) / 1000);
      var days = Math.floor((Date.now() - new Date('2026-01-01T00:00:00Z')) / 86400000);
      print('this tab: ' + secs + 's · this domain: ' + days + ' days, give or take');
      print('  <span class="console__dim">`run` if you want to keep the monk\'s</span>');
    },
    neofetch: function () {
      print(
        '  <span class="console__accent">   ___   </span>   visitor@monk97\n' +
        '  <span class="console__accent">  / _ \\  </span>   ' + '-'.repeat(14) + '\n' +
        '  <span class="console__accent"> | | | | </span>   host    monk97.me\n' +
        '  <span class="console__accent"> | |_| | </span>   shell   ' + (navigator.platform || 'browser') + '\n' +
        '  <span class="console__accent">  \\___/  </span>   theme   ' + (window.__theme ? window.__theme.get() : '?') + '\n' +
        '  <span class="console__accent">         </span>   uptime  ' + Math.round((Date.now() - BOOTED) / 1000) + 's\n' +
        '  <span class="console__accent">         </span>   stack   html, css, and some opinions'
      );
    },
    echo: function (arg, rest) { print(esc(rest || arg || '')); },
    source: function () {
      print('static files, all of them. view-source works, and so does this:');
      print('  <a href="' + LINKS.source + '" target="_blank" rel="noopener">' + esc(LINKS.source) + '</a>');
    },
    home:     function () { goTo('home'); },
    writing:  function () { goTo('writing'); },
    projects: function () { goTo('projects'); },
    resume:   function () { goTo('resume'); },
    github:   function () { openLink('github'); },
    linkedin: function () { openLink('linkedin'); },
    email:    function () { openLink('email'); },
    lab:      function () { goTo('lab'); },

    /* One place to change how the site behaves, rather than a command each. */
    settings: function (arg, all) {
      /* the dispatcher hands us (parts[1], everything-after-the-command) */
      var rest = (all || '').split(/\s+/)[1] || '';
      var MOTION = 'monk97:motion';
      var root = document.documentElement;
      var pad = function (v) { return (v + '        ').slice(0, 8); };

      var motionGet = function () {
        return root.getAttribute('data-motion') || 'auto';
      };
      var motionSet = function (v) {
        if (v === 'auto') root.removeAttribute('data-motion');
        else root.setAttribute('data-motion', v);
        try {
          if (v === 'auto') localStorage.removeItem(MOTION);
          else localStorage.setItem(MOTION, v);
        } catch (e) {}
      };

      var show = function () {
        print('  <span class="console__dim">setting   value    options</span>');
        print('  theme     ' + pad(window.__theme ? window.__theme.get() : 'auto')
              + ' auto light dark');
        print('  motion    ' + pad(motionGet()) + ' auto reduced');
        if (window.__labView)
          print('  view      ' + pad(window.__labView.get()) + ' ' + window.__labView.all.join(' '));
        print('  <span class="console__dim">`settings &lt;name&gt; &lt;value&gt;` to change \u00b7 '
              + '`settings reset` to clear</span>');
      };

      if (!arg) return show();

      if (arg === 'reset') {
        if (window.__theme) { window.__theme.set('auto'); renderTheme(); }
        motionSet('auto');
        return print('settings cleared. back to following the sun.');
      }
      if (arg === 'theme') {
        if (!rest) return print('theme=' + (window.__theme ? window.__theme.get() : 'auto'));
        if (['auto', 'light', 'dark'].indexOf(rest) < 0)
          return print('theme takes auto, light or dark.');
        window.__theme.set(rest); renderTheme();
        return print('theme=' + rest);
      }
      if (arg === 'view' && window.__labView) {
        if (!rest) return print('view=' + window.__labView.get());
        if (!window.__labView.set(rest)) return print('view takes: ' + window.__labView.all.join(', '));
        return print('view=' + rest);
      }
      if (arg === 'motion') {
        if (!rest) return print('motion=' + motionGet());
        if (['auto', 'reduced'].indexOf(rest) < 0)
          return print('motion takes auto or reduced.');
        motionSet(rest);
        return print('motion=' + rest + (rest === 'reduced'
          ? ' \u2014 animations off.' : ' \u2014 following your system.'));
      }
      print('no such setting: ' + arg);
      show();
    },

    theme: function (arg) {
      if (!window.__theme) return;
      if (['auto', 'light', 'dark'].indexOf(arg) > -1) window.__theme.set(arg);
      else window.__theme.next();
      renderTheme();
      print('theme=' + window.__theme.get());
    },
    history: function () {
      if (!HISTORY.length) return print('(nothing yet)');
      HISTORY.forEach(function (h, i) { print('  ' + (i + 1) + '  ' + esc(h)); });
    },
    man: function (arg) {
      if (!arg) return print('what manual page do you want?');
      var k = String(arg).toLowerCase();
      /* MAN entries are plain text and contain angle brackets — escape them,
       * or `cd <section>` prints as `cd` with the argument eaten as a tag. */
      var XM = (window.__extraCommands || {}).__man || {};
      if (XM[k]) return print(esc(XM[k]));
      print(MAN[k] ? esc(MAN[k])
                   : (COMMANDS[k] ? 'no manual entry for ' + esc(k) + '. it does what it says.'
                                  : 'no manual entry for ' + esc(k)));
    },
    coffee: function () { print('brewing… <span class="console__dim">(418)</span>'); },

    fortune: function () { print(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]); },

    whois: function () {
      print('domain    monk97.me');
      print('status    active, and finally pointing at something');
      print('serving   static files, no framework, no build step');
      print('registrar <span class="console__dim">between me and the registrar</span>');
    },

    tree: function () {
      print('monk97.me\n' + PAGES.map(function (p, i) {
        return (i < PAGES.length - 1 ? '├── ' : '└── ') + (p[1] + '            ').slice(0, 13) + p[2];
      }).join('\n'));
    },

    ping: function () {
      /* A real measurement, not a fake one — time a request to this page. */
      var t0 = performance.now();
      fetch(location.pathname, { method: 'HEAD', cache: 'no-store' })
        .then(function () {
          print('round trip: ' + Math.round(performance.now() - t0) + 'ms — you and this page are on speaking terms.');
        })
        .catch(function () { print('no reply. which is odd, since you are reading this.'); });
    },

    cowsay: function (arg, rest) {
      var say = (rest || arg || 'moo').slice(0, 40);
      var bar = '_'.repeat(say.length + 2);
      print(' ' + bar + '\n< ' + esc(say) + ' >\n ' + '-'.repeat(say.length + 2) +
            '\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||');
    },

    /* on other pages the prompt is a panel, and two at once is one too many */
    reach:   function (arg, rest) { print('unfolding some paper…'); if (!atHome) closeConsole(); reach((rest || '').trim()); },
    message: function (arg, rest) { COMMANDS.reach(arg, rest); },

    contact: function () {
      print('email is the fastest. I read it, eventually.');
      print('  <a href="' + LINKS.email + '">' + esc(LINKS.email.replace('mailto:', '')) + '</a>');
      print('  <span class="console__dim">`reach` sends me a short message from right here</span>');
      print('  <span class="console__dim">`resume` for the long version · `linkedin` if you must</span>');
    },

    hire: function () {
      print('flattering. the short version is on this page, the long version is `resume`.');
      COMMANDS.contact();
    },

    ask: function (arg, rest) {
      var q = (rest || arg || '').trim();
      if (!q) return print('ask what? <span class="console__dim">(e.g. `ask what do you work on`)</span>');
      print('not wired up yet — there is no model behind this prompt. <span class="console__dim">soon.</span>');
      print('in the meantime, `contact` reaches an actual human.');
    },

    weather: function () {
      /* Two hops: geojs resolves the visitor's IP to coordinates, Open-Meteo
       * turns those into conditions. Both send CORS headers and need no key.
       *
       * wttr.in was the obvious choice and does not work here — it sniffs
       * User-Agent and hands browsers a full HTML page instead of a line,
       * and fetch() cannot spoof User-Agent.
       *
       * The tradeoff, plainly: the visitor's IP reaches geojs. There is no
       * way to report someone's local weather without something learning
       * roughly where they are. Nothing is stored on this end.
       */
      var CODES = {
        0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast',
        45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle',
        55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle',
        61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain',
        67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow',
        77: 'snow grains', 80: 'showers', 81: 'showers', 82: 'heavy showers',
        85: 'snow showers', 86: 'snow showers', 95: 'thunderstorm',
        96: 'thunderstorm with hail', 99: 'thunderstorm with hail'
      };

      print('checking…');
      var done = false;
      var giveUp = setTimeout(function () {
        if (!done) { done = true; print('weather: the sky did not answer in time.'); }
      }, 8000);

      fetch('https://get.geojs.io/v1/ip/geo.json')
        .then(function (r) { return r.ok ? r.json() : Promise.reject(0); })
        .then(function (g) {
          var lat = parseFloat(g.latitude), lon = parseFloat(g.longitude);
          if (!isFinite(lat) || !isFinite(lon)) return Promise.reject(0);
          var where = g.city || g.region || 'wherever you are';
          return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat +
                       '&longitude=' + lon + '&current=temperature_2m,weather_code')
            .then(function (r) { return r.ok ? r.json() : Promise.reject(0); })
            .then(function (d) {
              var c = d && d.current;
              if (!c) return Promise.reject(0);
              if (done) return;
              done = true; clearTimeout(giveUp);
              print(esc(where) + ': ' + Math.round(c.temperature_2m) + '°C, ' +
                    (CODES[c.weather_code] || 'weather of some kind'));
            });
        })
        .catch(function () {
          if (done) return;
          done = true; clearTimeout(giveUp);
          print('weather: could not reach the sky.');
        });
    },

    /* he lives in monk.js, on the pages that show him. Anywhere else he's only a voice */
    monk: function () {
      if (!window.__monk) return print('monk: ' + FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
      window.__monk.talk(function (text, link) { print('monk: ' + esc(text) + (link ? '<a href="' + esc(link[1]) + '">' + esc(link[0]) + '</a>' : '')); });
    },
    run: function () {
      if (window.__monk && window.__monk.run) { print('keep him up. space jumps, esc ends it.'); closeConsole(); return window.__monk.run(); }
      print('to the hill…');
      setTimeout(function () { location.href = '/#run'; }, 350);
    },

    sudo:  function () { print('nice try.'); },
    clear: function () { out.innerHTML = ''; },
    exit:  function () { closeConsole(); }
  };

  /* Doors: addresses that are in the shipped file only in sealed form. The word
   * itself is the key, so without it there is nothing to read. That is
   * obscurity, not security: what is behind a door has its own lock.
   * scripts/seal.mjs makes them and explains the scheme. */
  var bytes = function (hex) { return new Uint8Array(hex.match(/../g).map(function (h) { return parseInt(h, 16); })); };
  var sha = function (b) { return crypto.subtle.digest('SHA-256', b).then(function (d) { return new Uint8Array(d); }); };
  var unlock = function (word) {
    var doors = window.__doors || [];
    if (!doors.length || !window.crypto || !crypto.subtle) return Promise.resolve(false);
    return sha(new TextEncoder().encode(word)).then(function (key) {
      var blocks = [];
      for (var i = 0; i < 8; i++) { var seed = new Uint8Array(key.length + 1); seed.set(key); seed[key.length] = i; blocks.push(sha(seed)); }
      return Promise.all(blocks);
    }).then(function (ks) {
      for (var d = 0; d < doors.length; d++) {
        var text = new TextDecoder().decode(bytes(doors[d]).map(function (b, i) { return b ^ ks[i >> 5][i & 31]; }));
        if (text.slice(0, 11) !== 'ts:https://') continue;
        print('open. in a new tab.');
        print('  <span class="console__dim">nothing there? it only answers on the private network.</span>');
        window.open(text.slice(3), '_blank', 'noopener');
        return true;
      }
      return false;
    }).catch(function () { return false; });
  };
  var shake = function () {
    if (atHome || calm()) return;
    var b = $('.console__inner', con);
    if (!b || !b.classList) return;
    b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  };

  if (con) {
    var run = function (raw) {
      var line = raw.trim().replace(/^\/+/, '');
      if (!line) return;
      print('<span class="console__echo">$</span> ' + esc(line));
      var parts = line.split(/\s+/);
      var cmd = parts[0].toLowerCase();
      if (parts.length === 1) cmd = named(cmd);
      /* A page may add commands, override built-ins, or claim words the
       * engine doesn't know (the lab's seal does). Same engine everywhere;
       * only the extras differ. */
      var X = window.__extraCommands || {};
      var api = { print: print, close: closeConsole, esc: esc };
      var notFound = function () { print(esc(cmd) + ': not found. try `help`.'); shake(); };
      if (typeof X[cmd] === 'function' && cmd.indexOf('__') !== 0) X[cmd](parts[1], parts.slice(1).join(' '), api);
      else if (COMMANDS[cmd]) COMMANDS[cmd](parts[1], parts.slice(1).join(' '));
      else {
        /* a sealed word opens a door; a wrong guess and a wrong command look the same */
        Promise.resolve(typeof X.__fallback === 'function' && X.__fallback(cmd, api)).then(function (handled) {
          return handled || unlock(cmd);
        }).then(function (handled) { if (!handled) notFound(); });
      }
    };

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var v = input.value.trim();
        if (v) { HISTORY.push(v); histPos = HISTORY.length; }
        run(input.value);
        input.value = '';
        return;
      }
      if (e.key === 'Escape') { closeConsole(); return; }

      /* up / down walk what you have typed, like any shell */
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (histPos > 0) { histPos -= 1; input.value = HISTORY[histPos]; }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (histPos < HISTORY.length - 1) { histPos += 1; input.value = HISTORY[histPos]; }
        else { histPos = HISTORY.length; input.value = ''; }
        return;
      }

      /* tab completes a command prefix; ambiguous prefixes list the options */
      if (e.key === 'Tab') {
        e.preventDefault();
        var typedSoFar = input.value.trim().toLowerCase();
        if (!typedSoFar) return;
        var hits = allNames().filter(function (c) { return c.indexOf(typedSoFar) === 0; });
        if (hits.length === 1) input.value = hits[0] + ' ';
        else if (hits.length > 1) print('  ' + hits.join('  '));
      }
    });

    if (atHome) input.addEventListener('focus', rise);

    $$('[data-console-close]').forEach(function (el) { el.addEventListener('click', closeConsole); });

    /* for the headless check in scripts/check-prompt.mjs, and for reach.js, which reports back here */
    window.__prompt = { run: run, names: allNames, say: print };
  }

  window.__letter = reach;                    /* for dog.js and monk.js */
  /* a link to #reach opens the letter, from this page or from another */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#reach"]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); reach('', a); }
  });
  if (location.hash === '#reach') {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    setTimeout(reach, 500, '');
  }

  /* ── help grows out of its button ──────────────────────────────── */

  var help = $('#help'), helpBtn = $('#b-help'), promptBtn = $('#b-prompt');
  var toggleHelp = function () {
    if (!help || !help.showModal) return;
    if (help.open) return help.close();
    help.showModal();
    var a = helpBtn.getBoundingClientRect(), b = help.getBoundingClientRect();
    if (b.width) move(help, [{ transform: 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')', opacity: .3 }, { transform: 'none', opacity: 1 }], 300);
  };
  if (help && helpBtn) {
    helpBtn.addEventListener('click', toggleHelp);
    help.addEventListener('click', function (e) { if (e.target === help || e.target.closest('[data-shut]')) help.close(); });
  }
  if (promptBtn && con) promptBtn.addEventListener('click', function () { if (con.classList.contains('is-open')) closeConsole(); else openConsole(); });

  if (!mid) return;

  /* ── parts of a long page: which one you are in, and how far ───── */

  var marks = $$(here === 'resume' ? '.sub-nav a' : '.toc a');
  var spots = function () {
    if (kind === 'lab') return $$('[data-part]').filter(function (e) { return e.offsetParent; });
    return marks.map(function (a) { return document.getElementById(a.hash.slice(1)); }).filter(Boolean);
  };
  var topOf = function (e) { return e.getBoundingClientRect().top - mid.getBoundingClientRect().top + mid.scrollTop; };
  var jump = function (e) { mid.scrollTo({ top: Math.max(0, topOf(e) - 14), behavior: calm() ? 'auto' : 'smooth' }); };
  var read = $('.read'), asked = 0, chosen = -1;
  var spy = function () {
    asked = 0;
    var end = mid.scrollHeight - mid.clientHeight, at = -1, line = mid.scrollTop + mid.clientHeight * .3;
    if (marks.length) {
      var s = spots();
      s.forEach(function (e, i) { if (topOf(e) <= line) at = i; });
      /* on a wide screen the résumé's skills and education sit beside its jobs */
      if (here === 'resume' && wide.matches && at > 1) at = topOf(s[1]) <= line ? 1 : 0;
      else if (here !== 'resume' && end > 0 && mid.scrollTop >= end - 4) at = marks.length - 1;
      if (chosen > -1) at = chosen;
      marks.forEach(function (a, i) { if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
    if (read) {
      var p = end > 0 ? Math.round(100 * mid.scrollTop / end) : 100;
      $('i', read).style.width = p + '%'; $('.pc', read).textContent = p + '%';
    }
  };
  if (marks.length || read) {
    mid.addEventListener('scroll', function () { if (!asked) asked = requestAnimationFrame(spy); }, { passive: true });
    window.addEventListener('resize', spy, { passive: true });
    /* The one you pick stays lit, even if the page is too short to bring it to the top, until you move on. */
    marks.forEach(function (a, i) { a.addEventListener('click', function () { chosen = i; spy(); }); });
    var moved = function () { chosen = -1; };
    ['wheel', 'touchmove', 'pointerdown'].forEach(function (t) { mid.addEventListener(t, moved, { passive: true }); });
    window.addEventListener('keydown', moved, true);
    spy();
  }

  /* The middle scrolls, not the window, so going back has to be told where you were. */
  var place = 'monk97:at:' + location.pathname;
  window.addEventListener('pagehide', function () { remember(place, mid.scrollTop); });
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (!lines && nav && nav.type === 'back_forward' && recall(place)) mid.scrollTo({ top: +recall(place), behavior: 'instant' });

  /* ── lists: the one you point at is shown beside them ──────────── */

  var rows = kind === 'list' ? $$('.rows .row') : [], cards = $$('.card'), peek = $('.peek'), at = -1;
  var pick = function (i, focus) {
    i = Math.max(0, Math.min(rows.length - 1, i));
    var same = at === i, first = at < 0; at = i;
    rows.forEach(function (r, k) { r.classList.toggle('on', k === i); });
    if (focus) { rows[i].focus({ preventScroll: true }); rows[i].scrollIntoView({ block: 'nearest' }); }
    if (same) return;
    if (cards.length) {
      rows.forEach(function (r, k) { r.setAttribute('aria-pressed', k === i); });
      cards.forEach(function (c, k) { c.classList.toggle('on', k === i); });
      if (!first) move(cards[i], [{ transform: 'translateY(8px)', opacity: .2 }, { transform: 'none', opacity: 1 }], 160);
    } else if (peek) {
      var t = function (c) { return $(c, rows[i]).textContent; }, go = make('p', 'go2');
      go.appendChild(make('b', '', 'enter')); go.appendChild(document.createTextNode(' reads it'));
      peek.className = 'peek ' + rows[i].closest('.group').className.replace('group', '').trim();
      peek.textContent = '';
      [make('div', 'cap2', t('.lead') + ' · ' + t('.rest')), make('h3', '', t('.t')), make('span', 'when', t('.when') + ' · ' + t('.mins') + ' read'), make('p', '', t('.line')), go]
        .forEach(function (e) { peek.appendChild(e); });
      if (!first) move(peek, [{ transform: 'translateY(6px)', opacity: .2 }, { transform: 'none', opacity: 1 }], 160);
    }
  };
  if (rows.length) {
    pick(0);
    rows.forEach(function (r, i) {
      r.addEventListener('focus', function () { pick(i); });
      r.addEventListener('click', function () { pick(i); });
      if (!cards.length) r.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && at !== i) pick(i); });
    });
  }

  /* ── the feed: a small card that grows out of its link ─────────── */

  var feed = $('a.feed'), slip = null;
  var fold = function (back) { if (!slip || slip.hidden) return; slip.hidden = true; feed.setAttribute('aria-expanded', 'false'); if (back) feed.focus(); };
  if (feed) {
    feed.setAttribute('aria-expanded', 'false');
    feed.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (slip && !slip.hidden) return fold();
      if (!slip) {
        slip = make('div', 'slip'); slip.setAttribute('role', 'group'); slip.setAttribute('aria-label', 'RSS feed');
        var url = location.origin.indexOf('http') ? 'https://monk97.me/feed.xml' : new URL(feed.getAttribute('href'), location.href).href;
        var line = make('p', 'slip__row'), copy = make('button', 'copy', 'copy'), look = make('a', '', 'see the file');
        copy.type = 'button'; look.href = feed.getAttribute('href'); line.appendChild(make('code', '', url.replace('https://', ''))); line.appendChild(copy);
        copy.addEventListener('click', function () {
          if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { copy.textContent = '✓'; copy.classList.add('done'); setTimeout(function () { copy.textContent = 'copy'; copy.classList.remove('done'); }, 1200); }, function () {});
        });
        [make('p', '', 'New pieces, in your own reader app. Nothing to sign up for.'), line, look].forEach(function (x) { slip.appendChild(x); });
        feed.parentNode.appendChild(slip);
        document.addEventListener('pointerdown', function (x) { if (!slip.contains(x.target) && !feed.contains(x.target)) fold(); });
        document.addEventListener('keydown', function (x) { if (x.key === 'Escape' && !slip.hidden) { x.stopPropagation(); fold(true); } }, true);
      }
      slip.hidden = false; feed.setAttribute('aria-expanded', 'true');
      move(slip, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300);
      $('.copy', slip).focus({ preventScroll: true });
    });
  }

  /* ── copy, and the button turns into a tick ────────────────────── */

  $$('.cs__code, .cs__prompt').forEach(function (p) {
    if (!navigator.clipboard) return;
    var box = make('div', 'box'), b = make('button', 'copy', 'copy');
    b.type = 'button'; b.setAttribute('aria-label', 'Copy');
    p.parentNode.replaceChild(box, p); box.appendChild(p); box.appendChild(b);
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(p.textContent).then(function () {
        b.textContent = '✓'; b.classList.add('done'); b.setAttribute('aria-label', 'Copied');
        setTimeout(function () { b.textContent = 'copy'; b.classList.remove('done'); b.setAttribute('aria-label', 'Copy'); }, 1200);
      }, function () {});
    });
  });

  /* ── keys ──────────────────────────────────────────────────────── */

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, k = e.key, stop = function () { e.preventDefault(); };
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
    if (con && con.classList.contains('is-open')) return;
    if (k === 'h' || k === '?') { stop(); return toggleHelp(); }
    if (help && help.open) return;
    if (k === '/') { stop(); return openConsole(); }
    if (k >= '1' && k <= '5') { location.href = PAGES[k - 1][1]; return; }

    var smooth = calm() ? 'auto' : 'smooth', list = rows.length && wide.matches;
    if (k === 'g') { stop(); if (list) pick(0, true); return toTop(); }
    if (k === 'G') { stop(); if (list) pick(rows.length - 1, true); return mid.scrollTo({ top: mid.scrollHeight, behavior: smooth }); }

    /* a to d are what stands beside the tabs: the résumé's parts, the lab's views */
    var sub = 'abcd'.indexOf(k), subs = kind === 'lab' || here === 'resume' ? $$('.sub-nav a, .sub-nav button') : [];
    if (k.length === 1 && sub > -1 && subs[sub]) { stop(); return subs[sub].click(); }

    /* the lab adds its own: view, open or close all, look back */
    if (window.__labKeys && window.__labKeys(k)) return stop();

    if (k === 'Escape') { if (here !== 'home') location.href = kind === 'piece' ? '/writing/' : '/'; return; }
    var by = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[k];
    if (by && list) { stop(); return pick(at + by, true); }
    if ((k === 'j' || k === 'k') && spots().length) {
      stop();
      var s = spots(), y = mid.scrollTop + 16;
      if (by > 0) { s = s.filter(function (x) { return topOf(x) > y + 4; })[0]; if (s) jump(s); return; }
      s = s.filter(function (x) { return topOf(x) < y - 20; }).pop();
      return s ? jump(s) : toTop();
    }
    if (kind === 'piece' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      var a = $('.around .' + (k === 'ArrowLeft' ? 'prev' : 'next'));
      if (a) { stop(); location.href = a.href; }
      return;
    }
    var idle = t === mid || t === document.body;
    if (k === 'Enter' && rows.length && idle) { stop(); if (rows[at].href) location.href = rows[at].href; else rows[at].focus(); return; }
    /* the window itself never scrolls, so the usual keys are passed to the middle */
    if (idle) {
      var page = mid.clientHeight * .85;
      var d = { ArrowDown: 70, ArrowUp: -70, PageDown: page, PageUp: -page, ' ': e.shiftKey ? -page : page }[k];
      if (d) { stop(); mid.scrollBy({ top: d, behavior: smooth }); }
      if (k === 'Home') { stop(); toTop(); }
      if (k === 'End') { stop(); mid.scrollTo({ top: mid.scrollHeight, behavior: smooth }); }
    }
  });
})();
