#!/usr/bin/env bash
# Local from-scratch build of Atomium (macOS/Linux).
#
# Usage:
#   script/build-local.sh            # install + native addons + build
#   script/build-local.sh --clean    # additionally removes node_modules and package-lock.json
#   script/build-local.sh --run      # launches the app after the build
#   (flags can be combined)
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$PWD"
CLEAN=0
RUN=0
for arg in "$@"; do
  case "$arg" in
    --clean) CLEAN=1 ;;
    --run) RUN=1 ;;
    *) echo "Unknown flag: $arg" >&2; exit 1 ;;
  esac
done

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

# 1) Prerequisites
step "Checking prerequisites"
command -v node >/dev/null || { echo "node is missing (the build requires Node 26)"; exit 1; }
echo "node $(node -v), npm $(npm -v)"
if ! grep -q "npm.pkg.github.com/:_authToken=" "$HOME/.npmrc" 2>/dev/null; then
  cat >&2 <<MSG
~/.npmrc has no token for GitHub Packages. Add this line (token with the read:packages scope):
  //npm.pkg.github.com/:_authToken=<TOKEN>
(e.g. TOKEN=\$(gh auth token) then:  echo "//npm.pkg.github.com/:_authToken=\$TOKEN" >> ~/.npmrc )
MSG
  exit 1
fi

# 2) Optional clean start
if [ "$CLEAN" = 1 ]; then
  step "Removing node_modules and package-lock.json"
  rm -rf node_modules package-lock.json
  # apm is installed from git: a stale lock would keep an old commit of it
  rm -rf apm/node_modules apm/package-lock.json
fi

# 3) Editor dependencies (without scripts - native addons are compiled separately)
step "npm install --ignore-scripts"
npm install --ignore-scripts --loglevel=error

# 4) Build script dependencies
if [ ! -d script/node_modules ]; then
  step "Installing build script dependencies (script/)"
  (cd script && npm install --loglevel=error)
fi

# 4b) apm (bundled package manager CLI, installed from git into apm/node_modules)
if [ ! -d apm/node_modules/atom-package-manager ]; then
  step "Installing apm"
  node -e "require('./script/lib/install-apm')(false)"
fi

# 5) Compile native addons (nslog, ... - the app crashes on start without them)
step "Compiling native addons"
node -e "require('./script/lib/run-apm-install')(process.cwd(), false)"
[ -f node_modules/nslog/build/Release/nslog.node ] || { echo "nslog.node failed to compile"; exit 1; }

# 6) Build (the snapshot cache must go, otherwise stale state may remain)
step "Building the app"
rm -rf "$HOME/.atomium/snapshot-cache"
node script/build --no-bootstrap

# 7) Result
APP=$(ls -d out/Atomium*.app out/atomium-*/atomium 2>/dev/null | head -1 || true)
step "Done: ${APP:-out/}"
echo "The 'v8 context snapshot generator SIGTRAP' warning and the missing '.icon' are known and non-blocking."

if [ "$RUN" = 1 ] && [ -n "$APP" ]; then
  case "$APP" in
    *.app) open "$APP" ;;
    *) "$APP" & ;;
  esac
fi
