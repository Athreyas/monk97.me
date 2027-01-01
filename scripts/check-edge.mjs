/* check-edge.mjs — the two workers, asked directly. No network.
 * The lab's numbers reach /lab, a push is still taken or refused, and the old
 * address forwards without ever being remembered or sending anyone in a circle. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const top = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (p) => import('data:text/javascript;base64,' + fs.readFileSync(path.join(top, p)).toString('base64'));
const { default: site } = await load('sites/root/_worker.js'), { default: lab } = await load('sites/lab/_worker.js');
const read = (p) => fs.readFileSync(path.join(top, p), 'utf8');

let bad = 0, n = 0;
const chk = (ok, what) => { n++; if (!ok) { bad++; console.log('FAIL ' + what); } };
const store = new Map(), LAB_STATUS = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
const env = { LAB_STATUS, INGEST_TOKEN: 'secret', ASSETS: { fetch: async () => new Response('a file') } };
const get = (w, url, init) => w.fetch(new Request(url, init), env);

chk((await get(site, 'https://monk97.me/api/status')).status === 503, 'an empty store is said to be empty');
const doc = JSON.parse(read('sites/root/assets/status.json')); delete doc.fixture; doc.generated_at = '2026-12-31T08:08:24Z';
const push = (d, token = 'secret', host = 'monk97-lab.pages.dev') => get(lab, `https://${host}/api/ingest`, { method: 'POST', body: JSON.stringify(d), headers: { authorization: 'Bearer ' + token } });
chk((await push(doc, 'wrong')).status === 401, 'a wrong token is refused');
chk((await push({ ...doc, note: '192.168.1.1' })).status === 422, 'an address in a push is refused');
chk((await push(doc)).status === 200 && (await push(doc, 'secret', 'lab.monk97.me')).status === 200, 'a push is taken, under either name');
for (const [w, at] of [[site, 'https://monk97.me'], [lab, 'https://lab.monk97.me']]) {
  const r = await get(w, at + '/api/status');
  chk(r.status === 200 && r.headers.get('x-lab-source') === 'collector' && (await r.json()).generated_at === doc.generated_at, at + '/api/status gives the last push');
}
chk((await get(site, 'https://monk97.me/api/status', { method: 'POST' })).status === 405, 'the site takes no pushes');

const to = async (from, want) => { const r = await get(lab, from); chk(r.status === 302 && r.headers.get('location') === want && r.headers.get('cache-control') === 'no-store', `${from} → ${want}, got ${r.status} ${r.headers.get('location')}`); };
await to('https://lab.monk97.me/', 'https://monk97.me/lab');
await to('https://lab.monk97.me/?from=x', 'https://monk97.me/lab?from=x');
await to('https://lab.monk97.me/anything/else', 'https://monk97.me/lab');
await to('https://monk97-lab.pages.dev/', 'https://monk97.me/lab');
await to('https://0007ac81.monk97-lab.pages.dev/', 'https://monk97.me/lab');
await to('https://some-branch.monk97-lab.pages.dev/', 'https://some-branch.monk97-root.pages.dev/lab');
for (const p of ['/robots.txt', '/favicon.ico', '/assets/favicon.svg', '/assets/apple-touch-icon.png']) chk(fs.existsSync(path.join(top, 'sites/lab', p)) && (await get(lab, 'https://lab.monk97.me' + p)).status === 200, p + ' is there');
chk((await get(lab, 'https://lab.monk97.me/api/nope')).status === 404, 'an unknown /api address is not forwarded');

chk(!/^\/lab\/?\s/m.test(read('sites/root/_redirects')) && fs.existsSync(path.join(top, 'sites/root/lab.html')), 'monk97.me/lab is a page and forwards nowhere');
chk(JSON.stringify(JSON.parse(read('sites/root/_routes.json')).include) === '["/api/status"]', 'the worker of monk97.me gets one address, the rest stays static');
const pages = fs.readdirSync(path.join(top, 'sites/root'), { recursive: true }).filter((f) => /\.(html|js|css|txt|xml)$|_headers|_redirects/.test(f));
for (const f of pages) chk(!/lab\.monk97\.me/.test(read('sites/root/' + f)), f + ' names the old address');
for (const f of pages.filter((f) => f.endsWith('.html'))) chk(!/<a[^>]*href="\/lab"[^>]*target=/.test(read('sites/root/' + f)), f + ' opens the lab in a new tab');
console.log(bad ? `${bad} failed` : `ok: ${n} checks on the two workers and the forward`);
process.exit(bad ? 1 : 0);
