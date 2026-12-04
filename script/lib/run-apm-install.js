'use strict';

// Installs the dependencies of `packagePath` against the Electron headers.
// This replaces `apm install`: the bundled apm downloads Node 12, which does
// not exist for Apple Silicon, so it cannot run on current machines. npm's
// own `runtime`/`target`/`disturl` settings do the same job.

const childProcess = require('child_process');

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

  const installArgs = [ci ? 'ci' : 'install', '--ignore-scripts'];
  run(installArgs);

  // Only JavaScript is needed (e.g. a temporary install to run a package's
  // transpiler): skip native builds of the package's dependencies.
  if (options.ignoreScripts) return;

  // Electron refuses non context-aware addons, so patch their sources between
  // the (script-less) install and the native build.
  patchNativeAddons(packagePath);
  run(['rebuild']);
};
