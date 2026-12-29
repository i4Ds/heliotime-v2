#!/usr/bin/env bash
# Run the Heliotime unit tests.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

echo "Site unit tests"
node --experimental-strip-types --import ./site/tests/register.mjs --test site/tests/*.test.ts

echo "Server unit tests"
if command -v docker >/dev/null 2>&1 && docker image inspect heliotime-server:dev >/dev/null 2>&1; then
  docker run --rm \
    --entrypoint /usr/local/bin/_entrypoint.sh \
    -v "$root/server:/app" \
    -w /app \
    heliotime-server:dev \
    python -m unittest discover -s tests -v
else
  (
    cd server
    python3 -m unittest discover -s tests -v
  )
fi
