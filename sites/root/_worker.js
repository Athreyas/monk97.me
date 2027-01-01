/* monk97.me is static files. This answers one address, the numbers on /lab, and
 * _routes.json sends nothing else here.
 *
 *   GET /api/status   the collector's latest push, from the store it lands in
 *
 * The pushes arrive at the other project (sites/lab/_worker.js), which refuses
 * anything that looks like an address before it is stored. */
const json = (body, status, extra) =>
  new Response(body, { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', ...extra } });

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/status') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return json('{"error":"method"}', 405);
    const latest = await env.LAB_STATUS.get('latest');
    return latest ? json(latest, 200, { 'x-lab-source': 'collector' }) : json('{"error":"nothing stored yet"}', 503);
  },
};
