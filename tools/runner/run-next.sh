#!/usr/bin/env bash
# One runner tick. The systemd timer starts it every 5 minutes.
# It takes a free slot lock (1 slot by day, 2 at night), then runs one task and exits.
set -euo pipefail

REPO="${FB_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
export FB_REPO="$REPO"
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

# The claude CLI: FB_CLAUDE, else claude on PATH, else the newest copy that the desktop app ships.
if [[ -z "${FB_CLAUDE:-}" ]]; then
  if command -v claude >/dev/null 2>&1; then
    FB_CLAUDE="$(command -v claude)"
  else
    FB_CLAUDE="$(ls -d "$HOME"/.config/Claude/claude-code/*/*/claude 2>/dev/null | sort -V | tail -1 || true)"
  fi
fi
if [[ -z "${FB_CLAUDE:-}" || ! -x "$FB_CLAUDE" ]]; then
  echo "[$(date -Is)] ERROR: no claude CLI found. Set FB_CLAUDE." >&2
  exit 1
fi
export FB_CLAUDE

# status only reads files, and Bruno runs merge by hand: they need no slot.
if [[ "${1:-tick}" == status || "${1:-tick}" == merge ]]; then
  cd "$REPO" && exec "$REPO/node_modules/.bin/tsx" "$REPO/tools/runner/run-next.ts" "$@"
fi

hour=$((10#$(date +%H)))
if (( hour >= 23 || hour < 7 )); then slots="${FB_SLOTS_NIGHT:-2}"; else slots="${FB_SLOTS_DAY:-1}"; fi

mkdir -p "$REPO/tools/locks"
cd "$REPO"
for ((s = 1; s <= slots; s++)); do
  exec {fd}>"$REPO/tools/locks/slot-$s.lock"
  if flock -n "$fd"; then
    echo "[$(date -Is)] slot $s of $slots"
    "$REPO/node_modules/.bin/tsx" "$REPO/tools/runner/run-next.ts" "${1:-tick}"
    exit $?
  fi
  exec {fd}>&-
done
echo "[$(date -Is)] all $slots slot(s) are busy."
