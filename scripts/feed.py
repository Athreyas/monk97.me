#!/usr/bin/env python3
"""feed.py: the RSS feed of the writing page, for people who read sites in a reader app.

    python3 scripts/feed.py            # write sites/root/feed.xml, and the line that points to it in every page
    python3 scripts/feed.py --check    # only say whether something is behind

Titles, lines and links come from the list in writing/index.html, so a new piece only has to be added there. Its date
is the day its page first came into this repo, and stays what it is once it's in the feed. Nobody signs up for a feed
and nothing is known about who reads it: it is one more file.
"""
import datetime, email.utils, html, pathlib, re, subprocess, sys
from xml.sax.saxutils import escape

REPO = pathlib.Path(__file__).resolve().parent.parent
ROOT, SITE = REPO / 'sites/root', 'https://monk97.me'
FEED = ROOT / 'feed.xml'
LINK = '<link rel="alternate" type="application/rss+xml" title="monk97.me, writing" href="/feed.xml">'
check, behind = '--check' in sys.argv, []


def put(path, text):
    if path.exists() and path.read_text() == text: return
    behind.append(str(path.relative_to(REPO)))
    if not check: path.write_text(text)


old = FEED.read_text() if FEED.exists() else ''
known = dict(re.findall(r'<link>https://monk97\.me(/[^<]+)</link>.*?<pubDate>([^<]+)</pubDate>', old, re.S))


def born(link):
    if link in known: return email.utils.parsedate_to_datetime(known[link])
    log = subprocess.run(['git', 'log', '--follow', '--diff-filter=A', '--format=%aI', '--', f'sites/root{link}.html'], cwd=REPO, capture_output=True, text=True).stdout.split()
    return datetime.datetime.fromisoformat(log[-1]) if log else datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)


rows = re.findall(r'<a class="row" href="([^"]+)">.*?<span class="t">(.*?)</span>.*?<span class="line">(.*?)</span>', (ROOT / 'writing/index.html').read_text(), re.S)
assert rows, 'no pieces on the writing page'
plain = lambda s: escape(re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip())
pieces = sorted(((born(link), -i, link, plain(title), plain(line)) for i, (link, title, line) in enumerate(rows)), reverse=True)
items = ''.join(f'''
    <item>
      <title>{title}</title>
      <link>{SITE}{link}</link>
      <guid isPermaLink="true">{SITE}{link}</guid>
      <pubDate>{email.utils.format_datetime(at)}</pubDate>
      <description>{line}</description>
    </item>''' for at, _, link, title, line in pieces)
put(FEED, f'''<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>monk97.me, writing</title>
    <link>{SITE}/writing/</link>
    <description>Notes from building things, with the commands left in.</description>
    <language>en</language>
    <lastBuildDate>{email.utils.format_datetime(pieces[0][0])}</lastBuildDate>
    <atom:link href="{SITE}/feed.xml" rel="self" type="application/rss+xml"/>{items}
  </channel>
</rss>
''')
# so that a reader app finds it from any page's address
for page in sorted(ROOT.rglob('*.html')):
    text = page.read_text()
    if LINK not in text and 'rel="canonical"' in text:
        put(page, re.sub(r'(<link rel="canonical"[^>]*>\n)', rf'\1{LINK}\n', text, count=1))
print(f'{len(pieces)} pieces in the feed' + (f', {len(behind)} file(s) {"behind" if check else "written"}' if behind else ', up to date'))
sys.exit(1 if check and behind else 0)
