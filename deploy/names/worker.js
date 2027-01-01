/* resume, writing and projects.monk97.me: short names for the main pages.
 *
 * Each one leads to its page on monk97.me, so every page keeps one address and
 * nothing shared before changes. The lab isn't here: sites/lab forwards its name.
 * No page is served from here, so if this were gone only the short names would be.
 * Only the site icon is (the files in icons/): it comes before this code. */
const SITE = 'https://monk97.me';

export function target(address) {
  const { hostname, pathname, search } = new URL(address);
  const name = hostname.split('.')[0];
  const rest = pathname.replace(/\/{2,}/g, '/').replace(/^\/writing(?=\/|$)/, '').replace(/(.)\/$/, '$1');
  let to = '/';
  if (name === 'resume') to = '/resume';
  if (name === 'projects') to = '/projects/';
  if (name === 'writing') {
    to = !rest || rest === '/' ? '/writing/'
      : rest === '/lab-status' ? '/work/lab-status'            /* the case study keeps its own address */
      : '/writing' + rest;                                     /* writing.monk97.me/gpu is a piece */
  }
  return SITE + to + search;
}

export default {
  fetch(request) {
    return new Response(null, { status: 302, headers: { Location: target(request.url), 'Cache-Control': 'no-store' } });
  }
};
