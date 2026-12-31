#!/usr/bin/env python3
"""sync-frame.py — the top, the bottom, the prompt and the help are the same on every page.

There is no build step: each page is a complete file. This keeps the parts they share
in one place and writes them between the markers in every page of both sites:

    <!-- frame:top --> … <!-- /frame:top -->      skip link, logo, path, buttons, tabs
    <!-- frame:end --> … <!-- /frame:end -->      footer, prompt, help

What differs per page comes from <body data-page data-tab data-kind>. The line of links
beside the tabs (<div class="sub-nav">) belongs to the page and is kept as it is.

    python3 scripts/sync-frame.py            # write it into every page
    python3 scripts/sync-frame.py --check    # only say which pages are behind

A new post: copy a recent one, change its head, body attributes, words and sub-nav, run this.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LAB = 'https://lab.monk97.me/'
TABS = [('home', 'home', '/'), ('resume', 'résumé', '/resume'), ('lab', 'lab', LAB), ('writing', 'writing', '/writing/'), ('projects', 'projects', '/projects/')]
HINTS = {
    'page':  [('teal', '/', 'prompt'), ('lav', 'h', 'help'), ('blue', '1-5', 'pages'), ('mauve', '↑↓', 'scroll')],
    'list':  [('teal', '/', 'prompt'), ('lav', 'h', 'help'), ('blue', '1-5', 'pages'), ('mauve', '↑↓', 'move'), ('green', 'enter', 'open')],
    'piece': [('teal', '/', 'prompt'), ('lav', 'h', 'help'), ('mauve', 'j k', 'next part'), ('blue', '← →', 'other pieces'), ('mauve', 'g G', 'top, bottom'), ('peach', 'esc', 'back')],
    'lab':   [('teal', '/', 'prompt'), ('lav', 'h', 'help'), ('blue', '1-5', 'pages'), ('green', 'a-d', 'view'), ('yellow', 'o', 'open or close all'), ('mauve', '← →', 'look back')],
}
# The monk: thirteen blocks square, sitting on the prompt's cursor. site.css makes it breathe.
LOGO = '''<svg viewBox="0 0 13 13" shape-rendering="crispEdges" aria-hidden="true"><g class="logo__m"><path class="logo__t" d="M5 0h3v1h-3zM4 1h5v1h-5zM4 2h5v1h-5zM5 3h3v1h-3zM1 8h2v1h-2zM10 8h2v1h-2z"/><path class="logo__p" d="M3 4h7v1h-7zM2 5h9v1h-9zM2 6h2v1h-2zM5 6h3v1h-3zM9 6h2v1h-2zM2 7h2v1h-2zM5 7h3v1h-3zM9 7h2v1h-2zM5 8h3v1h-3zM1 9h11v1h-11zM0 10h13v1h-13z"/><rect class="logo__d" x="9.4" y="2.5" width="0.6" height="0.6"/><rect class="logo__d" x="10.4" y="1.3" width="0.85" height="0.85"/><rect class="logo__d" x="11.7" y="0" width="1.1" height="1.1"/></g><path class="logo__l" d="M2 12h9v1h-9z"/></svg>'''
HELP = '''<dialog id="help" aria-labelledby="help-h"><button type="button" class="x" data-shut>close ×</button>
<div class="cols"><div>
<h2 id="help-h">the keys</h2><dl><dt class="teal">/</dt><dd>Opens the prompt. Esc closes it.</dd><dt class="lav">h</dt><dd>Opens and closes this help.</dd><dt class="blue">1 to 5</dt><dd>The five pages, from left to right.</dd><dt>↑ ↓</dt><dd>Move in a list, or scroll a page.</dd><dt>enter</dt><dd>Opens what is picked in the list.</dd><dt class="mauve">j k</dt><dd>Next and previous part of a long piece. In a list, down and up.</dd><dt class="mauve">g G</dt><dd>The top and the bottom.</dd><dt class="blue">← →</dt><dd>The piece before and the piece after.</dd><dt class="green">a to d</dt><dd>What stands beside the tabs: the résumé's parts, or the lab's four views.</dd><dt class="green">v</dt><dd>In the lab: the next view. ← → look back a day.</dd><dt class="yellow">o</dt><dd>In the lab: opens or closes service health.</dd><dt class="peach">esc</dt><dd>Closes what is open, or goes up one level.</dd></dl>
</div><div>
<h2>the prompt</h2><dl><dt class="teal">help</dt><dd>Lists every command. <code>man ls</code> explains one.</dd><dt class="teal">ls, cd</dt><dd>The pages, and going to one.</dd><dt class="teal">1 to 5</dt><dd>Then enter: opens that page, like the keys do.</dd><dt class="teal">tab</dt><dd>Completes a command.</dd><dt class="teal">↑ ↓</dt><dd>What you typed before.</dd></dl>
<h2>at the top</h2><dl><dt>~</dt><dd>Where you are. Every part before the last one is a link.</dd><dt>theme=</dt><dd>Light while the sun is up and dark after, or stays light or dark.</dd></dl>
</div></div></dialog>'''
CONSOLE = '''<div class="console" aria-hidden="true" inert>
<div class="console__inner"><span class="cap">prompt</span><button type="button" class="x console__esc" data-console-close>close ×</button>
<div class="console__out" role="log" aria-live="polite"></div>
<div class="console__line"><span class="console__sigil" aria-hidden="true">$</span><input class="console__in" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command prompt. Type help for commands, escape to close."></div></div>
</div>'''


def top(page, tab, kind, sub, base):
    to = lambda p: p if p.startswith('https:') else base + p
    up = f'<span class="sep">/</span><a href="{to("/writing/")}">writing</a>' if kind == 'piece' else ''
    path = '' if page == 'home' else f'{up}<span class="sep">/</span><span class="here">{page}</span>'
    tabs = ''.join(
        f'\n    <a href="{to(p)}"' + (f' aria-current="{"page" if key == page else "true"}"' if key == tab else '')
        + f' aria-keyshortcuts="{i}">{name} <span class="key" aria-hidden="true">[{i}]</span></a>' for i, (key, name, p) in enumerate(TABS, 1))
    return f'''<a class="skip" href="#mid">Skip to the page</a>
<header id="head">
  <a class="logo" href="{to('/')}" aria-label="monk97.me, home">{LOGO}</a>
  <div class="frame"><nav class="path" aria-label="Where you are"><span class="lav" aria-hidden="true">~</span> <a href="{to('/')}">monk97.me</a>{path}</nav>
    <div class="ctl"><button type="button" class="theme"><span class="theme__k">theme=</span><span class="theme__val">auto</span></button><button type="button" class="pill teal" id="b-prompt"><span>/</span> prompt</button><button type="button" class="pill lavbg" id="b-help" aria-haspopup="dialog"><span>h</span> help</button></div></div>
  <div class="bar"><nav class="tabs" aria-label="Pages">{tabs}
  </nav>{sub}</div>
</header>'''


def end(own_prompt, kind, page=''):
    hints = (HINTS[kind][:3] + [('mauve', '↑', 'look up')] if page == 'home' else HINTS[kind]) + ([('green', 'a-d', 'parts')] if page == 'resume' else [])
    keys = ''.join(f'<span class="{c}"><b>{k}</b> {t}</span>' for c, k, t in hints)
    sky = ('<span class="skyday" hidden></span>', '<button type="button" class="skyctl" aria-label="Movement in the sky">sky=<b>moving</b></button> ') if page == 'home' else ('', '')
    foot = f'<footer id="foot"><span class="keys">{keys}</span><span class="est">{sky[0]}<span>monk97.me</span> {sky[1]}<span>EST. 2026</span></span></footer>'
    return '\n'.join([foot] + ([] if own_prompt else [CONSOLE]) + [HELP])   # home has the prompt in the page itself


def main():
    check, behind = '--check' in sys.argv, 0
    for site, base in (('root', ''), ('lab', 'https://monk97.me')):
        for f in sorted((ROOT / 'sites' / site).rglob('*.html')):
            old = f.read_text()
            m = re.search(r'<body data-page="([^"]*)" data-tab="([^"]*)" data-kind="([^"]*)"', old)
            sub = re.search(r'<div class="sub-nav"[^>]*>.*?</div>', old, re.S)
            if not (m and sub and old.count('<!-- frame:top -->') == 1 and old.count('<!-- frame:end -->') == 1):
                print(f'  FAIL {f.relative_to(ROOT)}: no frame markers, sub-nav or body attributes'); behind += 1; continue
            page, tab, kind = m.groups(); new = old
            for name, text in (('top', top(page, tab, kind, sub[0], base)), ('end', end('console--home' in old, kind, page))):
                new = re.sub(rf'(<!-- frame:{name} -->\n).*?(<!-- /frame:{name} -->)', lambda x: x[1] + text + '\n' + x[2], new, flags=re.S)
            if new == old: continue
            behind += 1; print(f'  {"behind" if check else "wrote"} {f.relative_to(ROOT)}')
            if not check: f.write_text(new)
    print('frame: every page is in step' if not behind else f'frame: {behind} page(s) {"behind" if check else "written"}')
    return 1 if check and behind else 0


if __name__ == '__main__':
    sys.exit(main())
