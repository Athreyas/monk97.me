# Two other home pages

Drawn on December 30, 2026 with the new look. The prompt one was chosen for `sites/root/index.html`. These are kept for later and are not deployed, since only the folders in `sites/` are.

- `latest.html`: your words, with the newest posts beside them.
- `quiet.html`: your name, your words and one row of links, in the middle of the page.
- `homes.css`: the few rules only these two need.

To use one: copy it over `sites/root/index.html`, append `homes.css` to `sites/root/assets/site.css`, then run `sync-shared.sh`, `sync-frame.py` and `stamp-assets.py`. In `latest.html` the five posts are written by hand, so bring them up to date first.
