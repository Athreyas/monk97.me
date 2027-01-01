/* The lab's other half: the collector pushes here, and everybody else is sent on to
 * the page, which is monk97.me/lab.
 *
 *   POST /api/ingest   the collector, with a bearer token, replaces the report
 *   GET  /api/status   the latest report, for whoever still reads it here
 *   icons, robots.txt  as they are
 *   *                  302 to monk97.me/lab
 *
 * The forward is never a permanent one and is never kept. Inside the network this
 * name is another site, and a browser that remembered the forward could not open it.
 *
 * The feed carries labels, states and numbers. A push is refused outright
 * if anything in it looks like an address — the page must never be able to
 * publish one even if the collector is misconfigured.
 */
const LEAK = /\b(?:\d{1,3}\.){3}\d{1,3}\b|\.lab\.monk97\.me|\.lab\b|https?:\/\/|:\d{2,5}\b|\.local\b|\.ts\.net\b/i;
const ISO8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const MAX_BYTES = 64 * 1024;

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

/* What the host runs is public; which version is not, because a version number
 * says which holes to try. The collector leaves it out as well. Doing it here
 * covers a collector that is older than that rule. */
function hideVersion(doc) {
  for (const row of Array.isArray(doc.spec) ? doc.spec : [])
    if (row && row.k === 'PLATFORM' && typeof row.v === 'string') row.v = row.v.replace(/\s+v?\d.*$/i, '');
  return doc;
}

const KEPT = /^\/(?:robots\.txt|favicon\.ico|assets\/(?:favicon\.svg|apple-touch-icon\.png))$/;

/* Where the page is. A preview of this project, named after its branch, leads to the
 * same branch of the site, so that the forward can be tried before it is live. */
export function page(url) {
  const branch = /^(.+)\.monk97-lab\.pages\.dev$/.exec(url.hostname);
  const site = branch && !/^[0-9a-f]{8}$/.test(branch[1]) ? `https://${branch[1]}.monk97-root.pages.dev` : 'https://monk97.me';
  return site + '/lab' + url.search;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/status') {
      if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method' }, 405);
      const latest = await env.LAB_STATUS.get('latest');
      if (latest) return json(hideVersion(JSON.parse(latest)), 200, { 'x-lab-source': 'collector' });
      return json({ error: 'nothing stored yet' }, 503);
    }

    if (url.pathname === '/api/ingest') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405);
      const auth = request.headers.get('authorization') || '';
      const token = env.INGEST_TOKEN || '';
      if (!token || !auth.startsWith('Bearer ') || !timingSafeEqual(auth.slice(7), token))
        return json({ error: 'unauthorized' }, 401);

      const text = await request.text();
      if (text.length > MAX_BYTES) return json({ error: 'too large' }, 413);
      let doc;
      try { doc = JSON.parse(text); } catch { return json({ error: 'not json' }, 400); }
      if (doc.v !== 1 || !doc.summary || !Array.isArray(doc.categories) || !doc.generated_at)
        return json({ error: 'shape' }, 422);
      // generated_at is exempted from the leak walk below, so it has to be
      // proved a timestamp here rather than trusted
      if (typeof doc.generated_at !== 'string' || !ISO8601.test(doc.generated_at))
        return json({ error: 'generated_at must be an ISO 8601 UTC timestamp' }, 422);
      if (doc.fixture) return json({ error: 'fixture flag not allowed on a real push' }, 422);
      // Walk every string in the document; refuse the whole push on the first
      // address-like value. `generated_at` is skipped by key: the port rule
      // (:\d{2,5}) cannot tell a port from the time of day, so an honest
      // timestamp like 2026-09-27T08:08:24Z would refuse every real push. It
      // is validated as ISO 8601 above instead, which is stricter than the
      // leak rule, not looser.
      const stack = [['', doc]];
      while (stack.length) {
        const [key, v] = stack.pop();
        if (key === 'generated_at') continue;
        if (typeof v === 'string') { if (LEAK.test(v)) return json({ error: 'refused: value looks addressable', at: key }, 422); }
        else if (v && typeof v === 'object') for (const k in v) stack.push([k, v[k]]);
      }
      await env.LAB_STATUS.put('latest', JSON.stringify(hideVersion(doc)), { metadata: { at: doc.generated_at } });
      return json({ ok: true, at: doc.generated_at });
    }

    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    if (KEPT.test(url.pathname)) return env.ASSETS.fetch(request);
    return new Response(null, { status: 302, headers: { location: page(url), 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  },
};
