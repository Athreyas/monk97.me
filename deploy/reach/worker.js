/* monk97.me/api/reach: the far end of the letter that `reach` opens (sites/root/assets/reach.js).
 *
 *   GET  /api/reach   a ticket: proof of when somebody started writing
 *   POST /api/reach   { message, reply?, page?, ticket }  →  one plain-text email
 *
 * It can only ever write to one mailbox: the address is fixed in wrangler.toml, not taken from the request, so it is
 * no use for sending mail to anyone else. Nothing is auto-replied, and no message or address is stored or logged. The
 * only thing kept is today's count, per visitor and in total, under a salted hash that is deleted when the day (UTC) ends.
 */
const MAX_MESSAGE = 500;
const MAX_REPLY = 120;
const MAX_BYTES = 4096;
const PER_VISITOR = 5;             // messages a day
const PER_DAY = 50;                // messages a day, everyone together
const SOONEST = 3000;              // ms: nobody writes a message faster than this
const LATEST = 12 * 3600 * 1000;   // a page left open longer asks for a new ticket by itself

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' },
  });

/* Ordinary text: no control characters (which is what a header injection needs) and no bidi overrides (which make a
 * link read backwards). `line` is for anything that ends up in a header; the message may keep its line breaks. */
const ODD = /[\p{Cc}\u2028\u2029\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu;
const line = (v) => (typeof v === 'string' ? v : '').replace(ODD, ' ').replace(/\s+/g, ' ').trim();
const clean = (v) => (typeof v === 'string' ? v : '').split(/\r\n|\r|\n/).map(line).join('\n').replace(/\n{3,}/g, '\n\n').trim();
const size = (s) => [...s].length;

/* the same shape reach.js asks for */
const EMAIL = /^[^\s@<>"',;:()[\]\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i;

/* An IPv6 visitor usually holds a whole /64, so count that, not the address. */
export function visitorKey(ip) {
  if (!ip || !ip.includes(':')) return ip || 'unknown';
  const [head, tail] = ip.toLowerCase().split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, '')).join(':');
}

/* Reads at most MAX_BYTES; a body that lies about its length is cut off. */
async function readBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > MAX_BYTES) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  return new TextDecoder().decode(all);
}

/* Can the part after the @ get mail at all? Only the domain is asked about, at Cloudflare's own resolver, which this
 * runs on anyway. Says no only when the answer is a clear no; without an answer the message goes through. */
async function takesMail(domain) {
  const look = async (type) => {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, {
      headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(2500),
    });
    return r.ok ? r.json() : null;
  };
  try {
    const mx = await look('MX');
    if (!mx || (mx.Status !== 0 && mx.Status !== 3)) return true;
    if (mx.Status === 3) return false;                                            // no such domain
    const hosts = (mx.Answer || []).filter((a) => a.type === 15).map((a) => a.data.trim());
    if (hosts.length) return hosts.some((h) => !/^\d+\s+\.$/.test(h));            // "0 ." means: no mail here
    const a = await look('A');                                                     // without MX, mail goes to the host itself
    return !a || a.Status !== 0 || (a.Answer || []).some((x) => x.type === 1);
  } catch { return true; }
}

/* What lands in the inbox. Also used by the preview, so that it shows the real thing. */
export function compose({ message, reply, page }) {
  const first = line(message);
  return {
    subject: 'monk97.me: ' + [...first].slice(0, 60).join('') + (size(first) > 60 ? '…' : ''),
    text: message + '\n\n--\n' +
      'from: ' + (reply || 'no address given') + '\n' +
      'page: ' + (page || 'unknown') + '\n' +
      (reply ? 'Reply to this mail and it goes to them. ' : '') +
      'Nobody has checked that they are who they say; treat links with care.\n',
    ...(reply ? { replyTo: reply } : {}),
  };
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/reach') return json({ error: 'not found' }, 404);
    const quota = env.QUOTA.get(env.QUOTA.idFromName('all'));
    const ask = (op, ticket) => quota.fetch('https://quota/' + op, {
      method: 'POST', body: JSON.stringify({ who: visitorKey(request.headers.get('cf-connecting-ip')), ticket }),
    });

    if (request.method === 'GET') {
      if (/^(cross-site|same-site)$/.test(request.headers.get('sec-fetch-site') || '')) return json({ error: 'origin' }, 403);
      return json({ ticket: await (await ask('ticket')).text() });
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);

    // Browsers always send Origin on a POST. This keeps other sites from using the endpoint; it does not stop a
    // script, which is what the ticket and the counts are for.
    const allowed = String(env.ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(request.headers.get('origin') || '')) return json({ error: 'origin' }, 403);
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return json({ error: 'type' }, 415);

    const text = await readBody(request);
    if (text === null) return json({ error: 'too long' }, 413);
    let doc;
    try { doc = JSON.parse(text); } catch { return json({ error: 'not json' }, 400); }
    if (!doc || typeof doc !== 'object') return json({ error: 'shape' }, 400);

    // A field people never see. Whatever fills it in is told that all went well, and nothing is sent.
    if (doc.website) return json({ ok: true });

    const message = clean(doc.message);
    const reply = line(doc.reply);
    const page = /^\/[\w\-./]{0,100}$/.test(doc.page) ? doc.page : '';
    if (!message) return json({ error: 'empty' }, 400);
    if (size(message) > MAX_MESSAGE || size(reply) > MAX_REPLY) return json({ error: 'too long' }, 413);
    if (reply && !EMAIL.test(reply)) return json({ error: 'address' }, 400);

    const ticket = typeof doc.ticket === 'string' ? doc.ticket.slice(0, 120) : '';
    const taken = await ask('take', ticket);
    if (!taken.ok) return json({ error: await taken.text() }, taken.status);

    if (reply && !(await takesMail(reply.slice(reply.lastIndexOf('@') + 1).toLowerCase()))) {
      await ask('give', ticket);
      return json({ error: 'domain' }, 400);
    }
    try {
      await env.EMAIL.send({ from: { name: 'monk97.me', email: env.SENDER }, to: env.MAILBOX, ...compose({ message, reply, page }) });
    } catch (e) {
      console.error('send failed', (e && e.code) || 'unknown');   // never the message
      await ask('give', ticket);
      return json({ error: 'send' }, 502);
    }
    return json({ ok: true });
  },
};

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const utf8 = (s) => new TextEncoder().encode(s);

/* One object counts for the whole site, so the daily cap is exact. It also signs the tickets, with a key it makes up
 * itself each day, so there is no secret to set anywhere. */
export class Quota {
  constructor(state) { this.state = state; }

  async fetch(request) {
    const op = new URL(request.url).pathname.slice(1);
    const { who, ticket } = await request.json();
    return this.state.blockConcurrencyWhile(async () => {
      const now = new Date();
      const date = now.toISOString().slice(0, 10);
      let day = await this.state.storage.get('day');
      if (!day || day.date !== date) {
        day = { date, salt: crypto.randomUUID() + crypto.randomUUID(), total: 0, by: {}, used: {} };
        await this.state.storage.put('day', day);
        await this.state.storage.setAlarm(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
      }
      const secret = await crypto.subtle.importKey('raw', utf8(day.salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sign = async (s) => hex(await crypto.subtle.sign('HMAC', secret, utf8(s))).slice(0, 32);

      if (op === 'ticket') {
        const body = now.getTime().toString(36) + '.' + crypto.randomUUID().slice(0, 13);
        return new Response(body + '.' + (await sign('ticket ' + body)));
      }

      const [at, id, sig] = String(ticket || '').split('.');
      const age = now.getTime() - parseInt(at, 36);
      const key = (await sign('visitor ' + who)).slice(0, 24);
      const mine = day.by[key] || 0;
      if (!sig || sig !== (await sign('ticket ' + at + '.' + id)) || !(age <= LATEST)) return new Response('ticket', { status: 409 });

      if (op === 'give') {
        if (day.used[id] && mine > 0) { day.by[key] = mine - 1; day.total -= 1; delete day.used[id]; }
      } else {
        if (day.used[id]) return new Response('used', { status: 409 });       // this one already went out
        if (age < SOONEST) return new Response('ticket', { status: 409 });
        if (mine >= PER_VISITOR) return new Response('visitor limit', { status: 429 });
        if (day.total >= PER_DAY) return new Response('day limit', { status: 429 });
        day.by[key] = mine + 1;
        day.total += 1;
        day.used[id] = 1;
      }
      await this.state.storage.put('day', day);
      return new Response('ok');
    });
  }

  async alarm() { await this.state.storage.deleteAll(); }
}
