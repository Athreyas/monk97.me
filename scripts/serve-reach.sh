#!/usr/bin/env bash
# serve-reach.sh: monk97.me with a working `reach`, all on this machine.
#
# serve.sh is static files only, so /api/reach has nothing behind it there. This runs the real Worker in front of the
# real pages (and their _headers, so the security policy applies). Email is simulated: wrangler prints it, nothing is sent.
#
#   ./scripts/serve-reach.sh        # http://127.0.0.1:8090
#
# --local-upstream keeps the browser's own Origin; without it wrangler rewrites it to monk97.me and the Worker refuses.
set -euo pipefail
PORT="${1:-8090}"
cd "$(dirname "${BASH_SOURCE[0]}")/../deploy/reach"
exec npx wrangler dev --local --ip 127.0.0.1 --port "$PORT" --assets ../../sites/root \
  --local-upstream "127.0.0.1:$PORT" --upstream-protocol http \
  --var "ORIGINS:http://127.0.0.1:$PORT,http://localhost:$PORT"
