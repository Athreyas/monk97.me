# monk97.me

A personal site, a public status page for a home lab, and the collector that
feeds it. Static HTML and stdlib Python — no framework, no build step.

Live: **[monk97.me](https://monk97.me)** · **[lab.monk97.me](https://lab.monk97.me)**

## Layout

    sites/root/      monk97.me — home, résumé, writing (with selected work), projects
    sites/lab/       lab.monk97.me — status page + the Worker in front of it
    collector/       labpush — runs inside the network, pushes out
    scripts/         local preview, fixture generator, pre-deploy checks
    deploy/lab/      wrangler config for the lab Pages project
    deploy/names/    resume, writing and projects.monk97.me: short names that lead to the pages

## How a page is made

Every page is a complete HTML file. What they share is written into each one
between markers, so there is still nothing to build:

- `sites/root/assets/site.css`, `site.js`, `theme.js`, `doors.js` belong to
  the root site; `sync-shared.sh` copies them to the lab, which adds `lab.css`,
  `status.js`, `lab.js` and `lab-picture.js`.
- The top, the footer, the prompt and the help come from
  `scripts/sync-frame.py`. Change them there and run it.
- A new post: copy a recent one in `sites/root/writing/`, change its head, the
  attributes on `<body>`, the words and the `sub-nav`, add its row to
  `writing/index.html`, then run the scripts below. `scripts/reading-time.py`
  writes how long it takes to read, there and in the list.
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
- **Birds** fly off when a mouse moves near them, come back within two seconds and leave
  it alone for the next seven to ten.
- **Theme:** `auto` is light while the sun is up and dark after, by the visitor's clock
  (`theme.js`, on both sites).
- `sky=moving` in the footer stops it. Reduce Motion gives a still picture, and the
  footer then says `sky=still`. It rests in a hidden tab.

## How the status page gets its data

The page is static. A collector inside the network pushes to the edge; the
page reads whatever landed last.

    host ──POST /api/ingest (bearer)──► KV ──GET /api/status──► page
                                         └─ falls back to the shipped fixture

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
    ./scripts/serve.sh lab 8081  # lab.monk97.me on :8081

`serve.sh` mirrors Cloudflare Pages' routing (extensionless URLs, custom 404)
so links behave locally the way they will in production.

## Checks

    python3 scripts/make-fixture.py    # regenerate the sample feed
    python3 scripts/check-css.py       # every class in the HTML has a rule
    node    scripts/check-render.mjs   # each status view actually draws
    node    scripts/check-prompt.mjs   # the `/` prompt answers the same on every page
    bash    scripts/sync-shared.sh     # copy the shared files to the lab (--check to verify)
    python3 scripts/sync-frame.py      # write the shared top and bottom into every page (--check to verify)
    python3 scripts/icons.py           # draw the icons for both sites and the short names from favicon.svg (--check to verify)
    python3 scripts/stamp-assets.py    # content-hash asset and icon URLs (before deploy)

The résumé PDF (`sites/root/athreyas-yelishetti-resume.pdf`) is built by
`scripts/resume-pdf.py`, a two-page layout in the style of `/resume`. After
any change to the words in `resume.html`, make the same change there, rerun
it and commit the PDF with the change. It refuses to write more than two
pages.

## Deploy

    (cd deploy/lab && npx wrangler pages deploy --branch=production)

The short names are a small Worker of their own, deployed only when they change
(`node scripts/check-names.mjs` first):

    (cd deploy/names && npx wrangler deploy)

Run `stamp-assets.py` first — Pages caches assets for four hours, so an
unstamped deploy serves new markup against stale CSS.
