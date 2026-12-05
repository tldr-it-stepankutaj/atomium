#!/usr/bin/env bash
# Lokální build Atomia od nuly (macOS/Linux).
#
# Použití:
#   script/build-local.sh            # install + nativní addony + build
#   script/build-local.sh --clean    # navíc smaže node_modules a package-lock.json
#   script/build-local.sh --run      # po buildu aplikaci spustí
#   (přepínače jdou kombinovat)
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$PWD"
CLEAN=0
RUN=0
for arg in "$@"; do
  case "$arg" in
    --clean) CLEAN=1 ;;
    --run) RUN=1 ;;
    *) echo "Neznámý přepínač: $arg" >&2; exit 1 ;;
  esac
done

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

# 1) Předpoklady
step "Kontrola předpokladů"
command -v node >/dev/null || { echo "Chybí node (build vyžaduje Node 26)"; exit 1; }
echo "node $(node -v), npm $(npm -v)"
if ! grep -q "npm.pkg.github.com/:_authToken=" "$HOME/.npmrc" 2>/dev/null; then
  cat >&2 <<MSG
V ~/.npmrc chybí token pro GitHub Packages. Přidej řádek (token s právem read:packages):
  //npm.pkg.github.com/:_authToken=<TOKEN>
(např. TOKEN=\$(gh auth token) a pak:  echo "//npm.pkg.github.com/:_authToken=\$TOKEN" >> ~/.npmrc )
MSG
  exit 1
fi

# 2) Volitelně čistý start
if [ "$CLEAN" = 1 ]; then
  step "Mažu node_modules a package-lock.json"
  rm -rf node_modules package-lock.json
fi

# 3) Závislosti editoru (bez skriptů – nativní addony se kompilují zvlášť)
step "npm install --ignore-scripts"
npm install --ignore-scripts --loglevel=error

# 4) Závislosti build skriptů
if [ ! -d script/node_modules ]; then
  step "Instaluji závislosti build skriptů (script/)"
  (cd script && npm install --loglevel=error)
fi

# 5) Kompilace nativních addonů (nslog, ... – bez toho aplikace hned spadne)
step "Kompilace nativních addonů"
node -e "require('./script/lib/run-apm-install')(process.cwd(), false)"
[ -f node_modules/nslog/build/Release/nslog.node ] || { echo "nslog.node se nezkompiloval"; exit 1; }

# 6) Build (snapshot cache musí pryč, jinak může zůstat starý stav)
step "Build aplikace"
rm -rf "$HOME/.atomium/snapshot-cache"
node script/build --no-bootstrap

# 7) Výsledek
APP=$(ls -d out/Atomium*.app out/atomium-*/atomium 2>/dev/null | head -1 || true)
step "Hotovo: ${APP:-out/}"
echo "Varování 'v8 context snapshot generator SIGTRAP' a chybějící '.icon' jsou známá a neblokují."

if [ "$RUN" = 1 ] && [ -n "$APP" ]; then
  case "$APP" in
    *.app) open "$APP" ;;
    *) "$APP" & ;;
  esac
fi
