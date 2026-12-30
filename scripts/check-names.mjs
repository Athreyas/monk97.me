/* Do the short names lead to pages that exist? No network: it asks the worker itself. */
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
console.log(bad ? `${bad} of ${n} failed` : `ok: all ${n} short addresses lead to a page`);
process.exit(bad ? 1 : 0);
