# monk97.me

A personal site, a public status page for a home lab, and the collector that
feeds it. Static HTML and stdlib Python — no framework, no build step.

Live: **[monk97.me](https://monk97.me)** · **[monk97.me/lab](https://monk97.me/lab)**

## Layout

    sites/root/      monk97.me — home, résumé, lab, writing (with selected work), projects
    sites/lab/       the Worker that takes the lab's pushes and forwards its old address to /lab
    collector/       labpush — runs inside the network, pushes out
    scripts/         local preview, fixture generator, pre-deploy checks
    deploy/root/     wrangler config for monk97.me
    deploy/lab/      wrangler config for the Worker in sites/lab
    deploy/reach/    the Worker behind the letter that `reach` opens
    deploy/names/    resume, writing and projects.monk97.me: short names that lead to the pages

## How a page is made

Every page is a complete HTML file. What they share is written into each one
between markers, so there is still nothing to build:

- Every page loads `site.css`, `site.js`, `theme.js` and `doors.js`. The lab adds
  `lab.css`, `status.js`, `lab.js` and `lab-picture.js`.
- The top, the footer, the prompt and the help come from
  `scripts/sync-frame.py`. Change them there and run it.
- A new post: copy a recent one in `sites/root/writing/`, change its head, the
  attributes on `<body>`, the words and the `sub-nav`, add its row to
  `writing/index.html`, then run the scripts below. `scripts/reading-time.py`
  writes how long it takes to read, there and in the list.
  `scripts/feed.py` adds it to the RSS feed (`/feed.xml`).
- The security policy in `_headers` refuses inline styles, so bars and small
  charts are SVG with percentages.

The home page is a prompt: the lines come in and push the rest up. Two other
layouts for it are kept in `design/homes/`, outside what is deployed. The site
as it looked before is on the branch `classic-2026-12-30`.

## The landscape

Behind the prompt on the home page there is a small pixel landscape that tells the
time: a flock of birds holds the numbers by day, stars by night. `sky.js` draws it on
canvases from one clock, `sky-days.js` adds the weekend's outings and the holidays, and
`land.js` puts it on each page: the whole sky on home, the hill at the foot of writing
and projects, only the monk beside the name on the résumé.

- **Holidays that follow the moon** are listed by year at the top of `sky-days.js`, for
  2027 and 2028. Add the next years before 2029.
- **A new project** needs a drawing: `THING` in `sky.js` is in the order of the projects page.
- **Weather** is the Bay Area's (San Francisco, Oakland, San Jose, Walnut Creek and the
  Altamont Pass together), or Hyderabad's for a visitor whose device is on an Asian time
  zone. No location is asked for. The visitor's browser reads it from Open-Meteo at most
  once in a quarter of an hour. It draws sunny, partly cloudy, cloudy, fog, drizzle,
  rain, thunderstorms or snow. Wind is an extra on top, only when the gusts of the places
  together reach 34 km/h, and the windmills on the far left turn faster with it. Point at
  `sky=` in the footer to read which. Without an answer the sky is clear and calm. To
  force one: localStorage `monk97:bay` (or `monk97:hyd`) =
  `{"at":<now in ms>,"is":"clear","wind":1}` (clear, some, clouds, fog, drizzle, rain,
  storm, snow; wind from 0 to 1), then reload.
- **Birds** fly off when a mouse moves near them, come back within about two seconds and
  then stay in place for four to five.
- **Theme:** `auto` is light while the sun is up and dark after, by the visitor's clock
  (`theme.js`).
- `sky=moving` in the footer stops it. Reduce Motion gives a still picture, and the
  footer then says `sky=still`. It rests in a hidden tab.

## The monk

Click him, or type `monk` in the prompt, and he says something.

- **So that people know:** a few seconds after a page opens he says hey, once a visit, then turns
  around and waves every half minute or so. Until he has been clicked, up to three of those come
  with a word. On the résumé he only waves. With reduced motion he says hey and stands still.

- **His words** are all in `monk-lines.js`: by page, by what he's doing, by the weather, and a few
  questions. `monk.js` picks them, follows him with a real button, and reads the newest piece from
  the writing page's own list, so nothing has to be updated by hand when a piece is added.
- **The uptime run** (`run.js`) starts from his bubble on the home page or with `run`. It is fetched
  only then. Space, a click or a tap jumps; the sky spells how long he has been up. The best time
  stays in the visitor's browser (`monk97:uptime`). With reduced motion he asks first.

## A message from a visitor

The dog on any page, `message` in the list on the home page, `reach` in the prompt of any page, or a link to `#reach`
opens a letter (`reach.js`, fetched only then): an address to write back to, and up to 500 characters.
It goes to `monk97.me/api/reach`, a Worker of its own in `deploy/reach/` in front of the static
site, which mails it on with Cloudflare Email Sending.

- **One mailbox, one sender.** Both are fixed in `wrangler.toml`, and the binding refuses any other.
  The visitor's address becomes the reply-to. It is checked for its shape and for whether its domain
  gets mail at all, never for whether it is really theirs.
- **Spam.** A ticket that is a few seconds old and works once, a field that people never see, five a
  day per visitor and fifty in total. A script that takes its time can still use up the fifty.
- **Nothing is kept** but the day's counts, under hashes that are deleted at the end of the UTC day.
- **The dog** (`dog.js`) is the way in on every page: he has a letter in his mouth, and a click on him
  opens it. Send it and he runs off with it, but only once the mail has really been handed over.
  Otherwise he brings it back and the words are still there. The monk talks about him now and then.
- **Once, in the dashboard:** the sending subdomain and the destination address. Email Routing stays
  off for monk97.me, because it would take over the mail records.
- **To switch it off,** delete the Worker's route. The letter then says it didn't go out.

## How the status page gets its data

The page is static. A collector inside the network pushes to the edge; the
page reads whatever landed last.

    host ──POST /api/ingest (bearer)──► KV ──GET /api/status──► page
           sites/lab/_worker.js              sites/root/_worker.js

With nothing to read, the page shows `assets/status.json`, marked as sample data.

Two properties are deliberate:

- **Nothing addressable is published.** Public labels are constants in
  `collector/publish-map.json`, never derived from a monitor's real name. A
  service that is not in the map is not published — fail closed.
- **The edge refuses to publish an address even by mistake.** `_worker.js`
  walks every string in a push and rejects the whole document if any value
  looks like an IP, port, URL or internal hostname. The collector applies the
  same rule to itself before sending.

The repo therefore contains no host, port or address. Docs that do are in a
separate private repo.

## Local preview

    ./scripts/serve.sh           # monk97.me on :8080
    ./scripts/serve-reach.sh     # the same with `reach` working, on :8090 (sends nothing)

`serve.sh` mirrors Cloudflare Pages' routing (extensionless URLs, custom 404)
so links behave locally the way they will in production.

## Checks

    python3 scripts/make-fixture.py    # regenerate the sample feed
    python3 scripts/check-css.py       # every class in the HTML has a rule
    node    scripts/check-render.mjs   # each status view actually draws
    node    scripts/check-prompt.mjs   # the `/` prompt answers the same on every page
    node    scripts/check-edge.mjs     # pushes are taken or refused, /lab gets its numbers, the old address forwards
    node    scripts/check-reach.mjs    # messages: limits, tickets, a fixed recipient, nothing kept
    python3 scripts/sync-frame.py      # write the shared top and bottom into every page (--check to verify)
    python3 scripts/feed.py            # write the RSS feed from the writing page (--check to verify)
    python3 scripts/icons.py           # draw the icons for every name from favicon.svg (--check to verify)
    python3 scripts/stamp-assets.py    # content-hash asset and icon URLs (before deploy)

The résumé PDF (`sites/root/athreyas-yelishetti-resume.pdf`) is built by
`scripts/resume-pdf.py`, a two-page layout in the style of `/resume`. After
any change to the words in `resume.html`, make the same change there, rerun
it and commit the PDF with the change. It refuses to write more than two
pages.

## Deploy

    (cd deploy/root && npx wrangler pages deploy --branch=production)
    (cd deploy/lab && npx wrangler pages deploy --branch=production)

Deploy them in that order when `/lab` or the forward changes, and go back in the
opposite one. Before January 2027 monk97.me/lab forwarded to the other address, so an
old root with the new forward would send a visitor in a circle.

The short names are a small Worker of their own, deployed only when they change
(`node scripts/check-names.mjs` first):

    (cd deploy/names && npx wrangler deploy)

So is the one that takes messages (`node scripts/check-reach.mjs` first). The first time it goes
out before the site, so that the letter never exists without it:

    (cd deploy/reach && npx wrangler deploy)

Run `stamp-assets.py` first — Pages caches assets for four hours, so an
unstamped deploy serves new markup against stale CSS.
