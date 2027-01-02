/* check-reach.mjs: the Worker behind `reach`, run in Node with a pretend mailbox, a pretend clock and pretend DNS.
 * Nothing is sent. */
import worker, { Quota, visitorKey } from '../deploy/reach/worker.js';

let fail = 0;
const chk = (ok, msg, got) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}${ok ? '' : '\n        got: ' + JSON.stringify(got)}`); if (!ok) fail = 1; };
const SITE = 'https://monk97.me';
const RealDate = Date; let skew = 0;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + skew])); } static now() { return RealDate.now() + skew; } };
const DNS = { 'example.com': { MX: { Status: 0, Answer: [{ type: 15, data: '10 mail.example.com.' }] } }, 'nowhere.test': { MX: { Status: 3 } }, 'nomail.test': { MX: { Status: 0, Answer: [{ type: 15, data: '0 .' }] } }, 'plain.test': { MX: { Status: 0 }, A: { Status: 0, Answer: [{ type: 1, data: '192.0.2.1' }] } }, 'empty.test': { MX: { Status: 0 }, A: { Status: 0 } } };
const asked = [];
globalThis.fetch = async (u) => { const q = new URL(u).searchParams; asked.push(q.get('name')); const d = DNS[q.get('name')]; if (!d) throw new Error('no network'); return Response.json(d[q.get('type')] || { Status: 0 }); };

function world() {
  const store = new Map(), sent = [], w = { sent, store, broken: false, alarm: null };
  let chain = Promise.resolve();
  const quota = w.quota = new Quota({
    storage: { get: async (k) => structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async (t) => { w.alarm = t; }, deleteAll: async () => store.clear() },
    blockConcurrencyWhile: (fn) => (chain = chain.then(fn)),
  });
  const env = {
    ORIGINS: SITE, SENDER: 'website@notify.monk97.me', MAILBOX: 'inbox@example.com',
    QUOTA: { idFromName: () => 'id', get: () => ({ fetch: (u, o) => quota.fetch(new Request(u, o)) }) },
    EMAIL: { send: async (m) => { if (w.broken) throw Object.assign(new Error('x'), { code: 'E_TEST' }); sent.push(m); } },
  };
  w.raw = (body, { ip = '203.0.113.7', origin = SITE, type = 'application/json', method = 'POST', path = '/api/reach', headers = {} } = {}) => {
    const h = { 'content-type': type, 'cf-connecting-ip': ip, ...headers };
    if (origin) h.origin = origin;
    return worker.fetch(new Request(SITE + path, { method, headers: h, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env);
  };
  w.ticket = async () => (await (await w.raw('', { method: 'GET', origin: '' })).json()).ticket;
  /* as the page does it: a ticket, a few seconds of writing, then the message */
  w.post = async (body, o) => { const ticket = await w.ticket(); skew += 4000; return w.raw({ ticket, ...body }, o); };
  return w;
}
const err = async (r) => (await r.json()).error;

{
  const w = world();
  const status = async (want, msg, ...a) => { const r = await w.raw(...a); chk(r.status === want, `${want} ${msg}`, r.status); };
  await status(405, 'for a PUT', '{}', { method: 'PUT' });
  await status(404, 'for any other path', {}, { path: '/api/other' });
  await status(403, 'for a ticket asked by another site', '', { method: 'GET', headers: { 'sec-fetch-site': 'cross-site' } });
  await status(403, 'with no origin', { message: 'x' }, { origin: '' });
  await status(403, 'from another site', { message: 'x' }, { origin: 'https://evil.example' });
  await status(403, 'from a lookalike origin', { message: 'x' }, { origin: SITE + '.evil.example' });
  await status(415, 'for a form post', 'message=x', { type: 'application/x-www-form-urlencoded' });
  await status(400, 'for broken JSON', '{');
  await status(400, 'for null', 'null');
  await status(400, 'for a blank message', { message: ' \n ' });
  await status(400, 'for a message that is not text', { message: { a: 1 } });
  await status(413, 'over 500 characters', { message: 'x'.repeat(501) });
  await status(413, 'for a long address', { message: 'x', reply: 'x'.repeat(121) });
  await status(413, 'over 4 KB', { message: 'x'.repeat(5000) });
  await status(400, 'for an address that is none', { message: 'x', reply: 'me@home' });
  await status(409, 'without a ticket', { message: 'x' });
  await status(409, 'with a made-up ticket', { message: 'x', ticket: 'mjx0000.aaaa.' + 'f'.repeat(32) });
  const quick = await w.raw({ message: 'x', ticket: await w.ticket() });
  chk(quick.status === 409 && await err(quick) === 'ticket', 'a message sent within three seconds is refused', quick.status);
  const old = await w.ticket(); skew += 13 * 36e5;
  chk((await w.raw({ message: 'x', ticket: old })).status === 409, 'so is a ticket from half a day ago');
  chk((await w.raw({ message: 'x', website: 'http://spam.example', ticket: 'x' })).status === 200, 'the hidden field is answered kindly');
  chk(w.sent.length === 0 && (w.store.get('day')?.total || 0) === 0, 'none of those sent mail or used up the limit', w.sent);
  chk((await w.post({ message: '\u{1F642}'.repeat(500) })).status === 200, '500 characters go through');
}
{
  const w = world();
  await w.post({ message: 'nice\r\nBcc: a@evil.example', reply: 'me@example.com', page: '/writing/gpu', to: 'x@evil.example' });
  const m = w.sent[0];
  chk(m.to === 'inbox@example.com' && m.from.email === 'website@notify.monk97.me' && !m.cc && !m.bcc, 'recipient and sender are fixed', m);
  chk(!/[\r\n]/.test(m.subject) && m.replyTo === 'me@example.com', 'the subject is one line, and a reply goes to the visitor', m);
  chk(!m.html && m.text.startsWith('nice\nBcc: a@evil.example\n\n--\n') && m.text.includes('page: /writing/gpu') && m.text.includes('from: me@example.com'), 'the body is plain text with their address and the page', m.text);
  const bad = await w.post({ message: 'hi', reply: 'a@b.co\r\nCc: x@evil.example', page: 'https://evil.example' });
  chk(bad.status === 400 && w.sent.length === 1, 'an address with a second header in it is refused', bad.status);
  await w.post({ message: 'hi', page: 'https://evil.example' });
  chk(!('replyTo' in w.sent[1]) && w.sent[1].text.includes('page: unknown') && w.sent[1].text.includes('no address given'), 'without an address there is no reply-to, and an odd page is not trusted', w.sent[1]);
  chk(!JSON.stringify([...w.store]).match(/nice|203\.0|example/), 'no message, address or IP is stored', [...w.store]);
  chk(w.alarm > Date.now() && w.alarm - Date.now() <= 864e5, 'the counts are set to be deleted within a day', w.alarm);
  await w.quota.alarm(); chk(w.store.size === 0, 'and the alarm deletes them', [...w.store]);
}
{
  const w = world(), say = async (reply) => { const r = await w.post({ message: 'x', reply }, { ip: '198.51.100.' + w.sent.length }); return r.status === 200 ? 'ok' : err(r); };
  chk(await say('a@nowhere.test') === 'domain' && await say('a@nomail.test') === 'domain' && await say('a@empty.test') === 'domain', 'a domain that cannot get mail is named');
  chk((w.store.get('day').total) === 0, 'and costs nobody a turn', w.store.get('day'));
  chk(await say('a@plain.test') === 'ok' && await say('a@unknown.test') === 'ok', 'a host without MX is fine, and so is no answer from DNS');
  chk(asked.every((n) => !n.includes('@')), 'DNS is only asked about the domain', asked);
}
{
  const w = world(), t = await w.ticket(); skew += 4000;
  const one = await w.raw({ message: 'x', ticket: t }), two = await w.raw({ message: 'x', ticket: t });
  chk(one.status === 200 && two.status === 409 && await err(two) === 'used' && w.sent.length === 1, 'the same letter sent twice arrives once', w.sent.length);
}
{
  const w = world(), ts = []; for (let i = 0; i < 8; i++) ts.push(await w.ticket()); skew += 4000;
  const codes = (await Promise.all(ts.map((ticket) => w.raw({ message: 'x', ticket })))).map((r) => r.status);
  chk(codes.filter((c) => c === 200).length === 5, 'one visitor gets five a day, even all at once', codes);
  chk((await w.post({ message: 'x' }, { ip: '203.0.113.8' })).status === 200, 'another visitor is unaffected');
  for (let i = 0; i < 60; i++) await w.post({ message: 'x' }, { ip: '198.51.100.' + i });
  chk(w.sent.length === 50, 'fifty a day in total', w.sent.length);
  const old = w.store.get('day'); old.date = '2000-01-01'; w.store.set('day', old);
  chk((await w.post({ message: 'x' })).status === 200, 'a new day starts again');
}
{
  const w = world(); w.broken = true;
  const real = console.error, logged = []; console.error = (...a) => logged.push(a.join(' '));
  const codes = []; for (let i = 0; i < 6; i++) codes.push((await w.post({ message: 'secret words' })).status);
  const t = await w.ticket(); skew += 4000; await w.raw({ message: 'x', ticket: t }); w.broken = false; const again = await w.raw({ message: 'x', ticket: t });
  console.error = real;
  chk(codes.every((c) => c === 502), 'a failed send says so and does not use up the limit', codes);
  chk(again.status === 200, 'and the same letter can be sent again', again.status);
  chk(logged.join().includes('E_TEST') && !logged.join().includes('secret'), 'the log has the error code, never the message', logged);
}
chk(visitorKey('2001:db8::1') === visitorKey('2001:0DB8:0:0:ffff::9') && visitorKey('2001:db8:0:1::1') !== visitorKey('2001:db8::1'), 'an IPv6 /64 counts as one visitor');
process.exit(fail);
