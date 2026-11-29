#!/usr/bin/env sh
# Philips F1 Web Driver - macOS / Linux launcher.
# Prefers Node.js, falls back to Python 3's built-in http.server.
set -e
cd "$(dirname "$0")"

PORT="${PORT:-8765}"

if command -v node >/dev/null 2>&1; then
  exec node serve.js "$@"
fi

if command -v python3 >/dev/null 2>&1; then
  (
    sleep 1
    if command -v open >/dev/null 2>&1; then
      open "http://127.0.0.1:$PORT/"
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "http://127.0.0.1:$PORT/"
    fi
  ) &
  echo ""
  echo "  Philips F1 Web Driver  .  SPK9418"
  echo "  http://127.0.0.1:$PORT/"
  echo "  Ctrl+C to stop."
  echo ""
  exec python3 -m http.server "$PORT" --bind 127.0.0.1
fi

echo "Need Node.js or Python 3 to serve this page." >&2
exit 1
