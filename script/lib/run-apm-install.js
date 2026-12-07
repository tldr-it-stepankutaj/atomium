'use strict';

// Installs the dependencies of `packagePath` against the Electron headers.
// This replaces `apm install`: the bundled apm downloads Node 12, which does
// not exist for Apple Silicon, so it cannot run on current machines. npm's
// own `runtime`/`target`/`disturl` settings do the same job.

const childProcess = require('child_process');
const fs = require('fs');
const path = require('path');

const CONFIG = require('../config');
const patchNativeAddons = require('./patch-native-addons');

module.exports = function(packagePath, ci, stdioOptions, options = {}) {
  const installEnv = Object.assign({}, process.env, {
    // Set resource path so tools that read Atomium's metadata can find it.
    ATOMIUM_RESOURCE_PATH: CONFIG.repositoryRootPath,
    npm_config_runtime: 'electron',
    npm_config_target: CONFIG.appMetadata.electronVersion,
    npm_config_disturl: 'https://electronjs.org/headers',
    npm_config_arch: process.arch,
    npm_config_target_arch: process.arch,
    npm_config_legacy_peer_deps: 'true',
    npm_config_audit: 'false',
    npm_config_fund: 'false'
  });

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const run = args =>
    childProcess.execFileSync(npm, args, {
      env: installEnv,
      cwd: packagePath,
      stdio: stdioOptions || 'inherit',
      shell: process.platform === 'win32'
    });

  // The main repository intentionally does not commit package-lock.json, so
  // `npm ci` cannot be used for its dependencies in CI. The bundled apm does
  // have a committed lockfile; keep using `npm ci` there for reproducibility.
  const hasLockfile =
    fs.existsSync(path.join(packagePath, 'package-lock.json')) ||
    fs.existsSync(path.join(packagePath, 'npm-shrinkwrap.json'));
  const installCommand = ci && hasLockfile ? 'ci' : 'install';
  const installArgs = [installCommand, '--ignore-scripts', '--loglevel=error'];
  run(installArgs);
  fixBrokenPackageMains(path.join(packagePath, 'node_modules'));

  // Only JavaScript is needed (e.g. a temporary install to run a package's
  // transpiler): skip native builds of the package's dependencies.
  if (options.ignoreScripts) return;

  // Electron refuses non context-aware addons, so patch their sources between
  // the (script-less) install and the native build.
  patchNativeAddons(packagePath);

  // Our N-API libs ship `prebuilds/` (ABI stable, loaded via node-gyp-build), so
  // only addons without prebuilds are compiled against the Electron headers.
  const toRebuild = nativeModulesWithoutPrebuilds(path.join(packagePath, 'node_modules'));
  // vscode-ripgrep has no binding.gyp, its postinstall downloads the rg binary.
  const ripgrep = path.join(packagePath, 'node_modules', 'vscode-ripgrep');
  if (fs.existsSync(ripgrep) && !fs.existsSync(path.join(ripgrep, 'bin'))) {
    patchRipgrepWindowsUnzip(ripgrep);
    toRebuild.push('vscode-ripgrep');
  }
  if (toRebuild.length > 0) run(['rebuild', '--loglevel=error', ...toRebuild]);
};

function nativeModulesWithoutPrebuilds(nodeModulesPath) {
  const names = [];
  if (!fs.existsSync(nodeModulesPath)) return names;
  const candidates = [];
  for (const entry of fs.readdirSync(nodeModulesPath)) {
    if (entry.startsWith('.')) continue;
    if (entry.startsWith('@')) {
      for (const scoped of fs.readdirSync(path.join(nodeModulesPath, entry))) candidates.push(`${entry}/${scoped}`);
    } else {
      candidates.push(entry);
    }
  }
  for (const name of candidates) {
    const dir = path.join(nodeModulesPath, name);
    if (!fs.existsSync(path.join(dir, 'binding.gyp'))) continue;
    // A lib is only skipped when it ships a prebuild for *this* platform; the
    // published tarballs currently contain darwin-arm64 only, so Linux/Windows
    // must compile them (otherwise "No native build was found" at startup).
    const prebuilt = path.join(dir, 'prebuilds', `${process.platform}-${process.env.npm_config_arch || process.arch}`);
    if (!fs.existsSync(prebuilt)) names.push(name);
  }
  return names;
}

// isbinaryfile@2.0.4 (used by scandal) declares `"main": "./lib/panino.js"`, a
// file that does not exist. Node falls back to index.js but prints DEP0128 on
// every start of the build, so point `main` at the real file.
function fixBrokenPackageMains(nodeModulesPath) {
  const candidates = [
    path.join(nodeModulesPath, 'isbinaryfile'),
    path.join(nodeModulesPath, 'scandal', 'node_modules', 'isbinaryfile')
  ];
  for (const dir of candidates) {
    const manifest = path.join(dir, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    const metadata = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    if (metadata.main && !fs.existsSync(path.join(dir, metadata.main)) && fs.existsSync(path.join(dir, 'index.js'))) {
      metadata.main = './index.js';
      fs.writeFileSync(manifest, JSON.stringify(metadata, null, 2) + '\n');
    }
  }
}

// vscode-ripgrep unzips its Windows download with PowerShell's Expand-Archive,
// which fails on current runners ("Cannot find an overload for
// ExtractToDirectory"). Windows ships bsdtar (System32\\tar.exe), which unpacks zip files too.
function patchRipgrepWindowsUnzip(ripgrepDir) {
  if (process.platform !== 'win32') return;
  const file = path.join(ripgrepDir, 'lib', 'download.js');
  if (!fs.existsSync(file)) return;
  const source = fs.readFileSync(file, 'utf8');
  const patched = source.replace(
    'await unzipWindows(zipPath, destinationDir);',
    // Call bsdtar by its full path: under Git bash `tar` is GNU tar, which reads
    // `C:\\...` as `host:path` ("Cannot connect to C: resolve failed").
    "await require('child_process').execFileSync(" +
      "require('path').join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe')," +
      " ['-xf', zipPath, '-C', destinationDir]);"
  );
  if (patched !== source) fs.writeFileSync(file, patched);
}
