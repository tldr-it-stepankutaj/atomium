#!/usr/bin/env bash
# Local build + run helper for Atomium (macOS / Linux).
#
#   ./dev.sh              build (no dependency install) and launch the app
#   ./dev.sh build        only build
#   ./dev.sh run          only launch the already built app
#   ./dev.sh bootstrap    install dependencies (patches + rebuilds native addons)
#   ./dev.sh full         bootstrap + build + launch
#   ./dev.sh clean        remove out/
#   ./dev.sh typecheck    tsc --noEmit
#
# Environment:
#   ATOMIUM_HOME   user data dir used for the test run (default: ~/.atomium-dev)
#   RUN_ARGS    extra arguments passed to the app, e.g. RUN_ARGS="/path/to/project"
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$PWD"
CMD="${1:-all}"

need_node() {
  command -v node >/dev/null || { echo "node not found (Node 26 required)"; exit 1; }
  local major
  major="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$major" -lt 24 ]; then
    echo "Node >= 24 required (Node 26 recommended), found $(node -v)"; exit 1
  fi
}

app_binary() {
  if [ "$(uname)" = "Darwin" ]; then
    local app
    app="$(find "$ROOT/out" -maxdepth 1 -name 'Atomium*.app' -print -quit 2>/dev/null || true)"
    [ -n "$app" ] || return 1
    local exe
    exe="$(find "$app/Contents/MacOS" -maxdepth 1 -type f -print -quit)"
    echo "$exe"
  else
    find "$ROOT/out" -maxdepth 2 -type f -name 'atomium*' -perm -u+x -print -quit 2>/dev/null
  fi
}

do_bootstrap() { need_node; node script/bootstrap; }
do_build()     { need_node; script/build --no-bootstrap "$@"; }

do_run() {
  local bin
  bin="$(app_binary || true)"
  if [ -z "$bin" ]; then echo "No built app in out/. Run: ./dev.sh build"; exit 1; fi
  export ATOMIUM_HOME="${ATOMIUM_HOME:-$HOME/.atomium-dev}"
  mkdir -p "$ATOMIUM_HOME"
  # The bundled dugite has no arm64 macOS git; use the system git. The github
  # package needs a directory containing bin/git and libexec/git-core, which is
  # not /usr for Homebrew (or Xcode) installs, so derive it from the git itself.
  if [ -z "${LOCAL_GIT_DIRECTORY:-}" ]; then
    LOCAL_GIT_DIRECTORY="$(git --exec-path 2>/dev/null | sed 's#/libexec/git-core$##')"
    LOCAL_GIT_DIRECTORY="${LOCAL_GIT_DIRECTORY:-/usr}"
  fi
  export LOCAL_GIT_DIRECTORY
  echo "Launching $bin (ATOMIUM_HOME=$ATOMIUM_HOME)"
  # shellcheck disable=SC2086
  exec "$bin" --foreground ${RUN_ARGS:-}
}

case "$CMD" in
  all)       do_build; do_run ;;
  build)     shift || true; do_build "$@" ;;
  run)       do_run ;;
  bootstrap) do_bootstrap ;;
  full)      do_bootstrap; do_build; do_run ;;
  clean)     rm -rf "$ROOT/out" ;;
  typecheck) npm run typecheck ;;
  *) sed -n '2,15p' "$0"; exit 1 ;;
esac
