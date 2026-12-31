/* Do the short names lead to pages that exist, and do they hold the site icon?
 * No network: it asks the worker itself. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const top = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(top, 'deploy/names/worker.js'));
const { default: worker } = await import('data:text/javascript;base64,' + code.toString('base64'));
const root = path.join(top, 'sites/root');
const there = (p) => [p + '.html', p + 'index.html'].some((f) => fs.existsSync(path.join(root, f)));

let bad = 0, n = 0;
const chk = (from, want) => {
  const r = worker.fetch(new Request(from)), to = r.headers.get('location'), u = new URL(to); n++;
  if (r.status !== 302 || to !== want || u.origin !== 'https://monk97.me' || !there(u.pathname)) { bad++; console.log(`FAIL ${from}: ${r.status} ${to}, expected ${want}`); }
};
chk('https://resume.monk97.me/', 'https://monk97.me/resume');
chk('https://resume.monk97.me/anything', 'https://monk97.me/resume');
chk('https://projects.monk97.me/', 'https://monk97.me/projects/');
chk('https://writing.monk97.me/', 'https://monk97.me/writing/');
chk('https://writing.monk97.me/writing/', 'https://monk97.me/writing/');
chk('https://writing.monk97.me/lab-status', 'https://monk97.me/work/lab-status');
chk('https://writing.monk97.me/?from=x', 'https://monk97.me/writing/?from=x');
chk('https://writing.monk97.me//gpu/', 'https://monk97.me/writing/gpu');
for (const f of fs.readdirSync(path.join(root, 'writing'))) {
  const piece = f.replace(/\.html$/, '');
  if (piece === f || piece === 'index') continue;
  for (const p of [`/${piece}`, `/${piece}/`, `/writing/${piece}`]) chk('https://writing.monk97.me' + p, 'https://monk97.me/writing/' + piece);
}
/* Cloudflare answers a file in icons/ before the worker runs, so a file there
 * with another name would take a short address away. */
const icons = { 'favicon.ico': 'favicon.ico', 'apple-touch-icon.png': 'assets/apple-touch-icon.png', 'apple-touch-icon-precomposed.png': 'assets/apple-touch-icon.png' };
const dir = path.join(top, 'deploy/names/icons'), held = fs.readdirSync(dir);
for (const f of held) if (!icons[f]) { bad++; console.log(`FAIL deploy/names/icons/${f}: not an icon`); }
for (const [f, same] of Object.entries(icons)) {
  if (!held.includes(f) || !fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(root, same)))) { bad++; console.log(`FAIL deploy/names/icons/${f}: not the site's icon`); }
}
if (!/^\[assets\]\ndirectory = "icons"$/m.test(fs.readFileSync(path.join(top, 'deploy/names/wrangler.toml'), 'utf8'))) { bad++; console.log('FAIL deploy/names/wrangler.toml does not send the icons along'); }
console.log(bad ? `${bad} failed` : `ok: all ${n} short addresses lead to a page, and the names have the icon`);
process.exit(bad ? 1 : 0);
