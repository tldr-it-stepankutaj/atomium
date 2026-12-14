'use strict';

const assert = require('assert');
const childProcess = require('child_process');
const fs = require('fs-extra');
const hostArch = require('@electron/get').getHostArch;
const includePathInPackagedApp = require('./include-path-in-packaged-app');
const getLicenseText = require('./get-license-text');
const path = require('path');
const spawnSync = require('./spawn-sync');
const template = require('underscore').template;

const CONFIG = require('../config');
const HOST_ARCH = hostArch();

module.exports = function() {
  const appName = getAppName();
  console.log(
    `Running electron-packager on ${
      CONFIG.intermediateAppPath
    } with app name "${appName}"`
  );
  return runPackager({
    appBundleId: 'com.github.atomium',
    appCopyright: `Copyright © 2014-${new Date().getFullYear()} GitHub, Inc. All rights reserved.`,
    appVersion: CONFIG.appMetadata.version,
    // Build for the host architecture (arm64 on Apple Silicon): native modules
    // are compiled for it, so the Electron binary must match.
    arch: HOST_ARCH,
    asar: { unpack: buildAsarUnpackGlobExpression() },
    buildVersion: CONFIG.appMetadata.version,
    derefSymlinks: false,
    download: { cache: CONFIG.electronDownloadPath },
    dir: CONFIG.intermediateAppPath,
    electronVersion: CONFIG.appMetadata.electronVersion,
    extendInfo: path.join(
      CONFIG.repositoryRootPath,
      'resources',
      'mac',
      'atomium-Info.plist'
    ),
    helperBundleId: 'com.github.atomium.helper',
    icon: path.join(
      CONFIG.repositoryRootPath,
      'resources',
      'app-icons',
      CONFIG.channel,
      'atomium'
    ),
    name: appName,
    out: CONFIG.buildOutputPath,
    overwrite: true,
    platform: process.platform,
    // Atomium doesn't have devDependencies, but if prune is true, it will delete the non-standard packageDependencies.
    prune: false,
    win32metadata: {
      CompanyName: 'GitHub, Inc.',
      FileDescription: 'Atomium',
      ProductName: CONFIG.appName
    }
  }).then(packagedAppPath => {
    let bundledResourcesPath;
    if (process.platform === 'darwin') {
      bundledResourcesPath = path.join(
        packagedAppPath,
        'Contents',
        'Resources'
      );
      setAtomiumHelperVersion(packagedAppPath);
    } else if (process.platform === 'linux') {
      bundledResourcesPath = path.join(packagedAppPath, 'resources');
      chmodNodeFiles(packagedAppPath);
    } else {
      bundledResourcesPath = path.join(packagedAppPath, 'resources');
    }
    chmodSpawnHelpers(packagedAppPath);

    return copyNonASARResources(packagedAppPath, bundledResourcesPath).then(
      () => {
        console.log(`Application bundle created at ${packagedAppPath}`);
        return packagedAppPath;
      }
    );
  });
};

function copyNonASARResources(packagedAppPath, bundledResourcesPath) {
  console.log(`Copying non-ASAR resources to ${bundledResourcesPath}`);
  fs.copySync(
    path.join(
      CONFIG.repositoryRootPath,
      'apm',
      'node_modules',
      'atom-package-manager'
    ),
    path.join(bundledResourcesPath, 'app', 'apm'),
    { filter: includePathInPackagedApp }
  );
  // apm is installed with run-apm-install.js (no --global-style), so its
  // dependencies are hoisted next to atom-package-manager instead of nested
  // inside it. Bundle them too, without overriding the nested native modules.
  const apmModulesPath = path.join(CONFIG.repositoryRootPath, 'apm', 'node_modules');
  const bundledApmModulesPath = path.join(
    bundledResourcesPath,
    'app',
    'apm',
    'node_modules'
  );
  for (const name of fs.readdirSync(apmModulesPath)) {
    if (name === 'atom-package-manager' || name === '.bin') continue;
    fs.copySync(
      path.join(apmModulesPath, name),
      path.join(bundledApmModulesPath, name),
      { filter: includePathInPackagedApp, overwrite: false, errorOnExist: false }
    );
  }
  // apm's own native modules were never compiled (its install runs without
  // rebuilding), so reuse the Electron builds from the root node_modules; apm
  // is run through the app binary with ELECTRON_RUN_AS_NODE.
  for (const name of ['git-utils', 'oniguruma', 'keytar']) {
    const built = path.join(
      CONFIG.repositoryRootPath,
      'node_modules',
      name,
      'build',
      'Release'
    );
    if (!fs.existsSync(built)) continue;
    fs.copySync(
      built,
      path.join(bundledApmModulesPath, name, 'build', 'Release'),
      { filter: src => !/\.(obj|o|a)$|obj\.target/.test(src) }
    );
  }
  if (process.platform !== 'win32') {
    // The bundled bin/apm runs a downloaded Node 12 (bin/node), which does not
    // exist for Apple Silicon; run apm through the app binary instead.
    const apmBinDir = path.join(bundledResourcesPath, 'app', 'apm', 'bin');
    const appExecutable =
      process.platform === 'darwin'
        ? path.join(bundledResourcesPath, '..', 'MacOS', CONFIG.executableName)
        : path.join(bundledResourcesPath, '..', CONFIG.executableName);
    const apmScriptPath = path.join(apmBinDir, 'apm');
    const apmScript = fs.readFileSync(apmScriptPath, 'utf8');
    const nodeLine = '"$binDir/$nodeBin" "$cliPath" "$@"';
    if (apmScript.includes(nodeLine)) {
      fs.writeFileSync(
        apmScriptPath,
        apmScript.replace(
          nodeLine,
          `ELECTRON_RUN_AS_NODE=1 exec "$binDir/${path.relative(
            apmBinDir,
            appExecutable
          )}" "$cliPath" "$@"`
        )
      );
    }
    // Existing symlinks on user systems point to an outdated path, so just symlink it to the real location of the apm binary.
    // TODO: Change command installer to point to appropriate path and remove this fallback after a few releases.
    fs.symlinkSync(
      path.join('..', '..', 'bin', 'apm'),
      path.join(
        bundledResourcesPath,
        'app',
        'apm',
        'node_modules',
        '.bin',
        'apm'
      )
    );
    fs.copySync(
      path.join(CONFIG.repositoryRootPath, 'atomium.sh'),
      path.join(bundledResourcesPath, 'app', 'atomium.sh')
    );
  }
  if (process.platform === 'darwin') {
    fs.copySync(
      path.join(CONFIG.repositoryRootPath, 'resources', 'mac', 'file.icns'),
      path.join(bundledResourcesPath, 'file.icns')
    );
  } else if (process.platform === 'linux') {
    fs.copySync(
      path.join(
        CONFIG.repositoryRootPath,
        'resources',
        'app-icons',
        CONFIG.channel,
        'png',
        '1024.png'
      ),
      path.join(packagedAppPath, 'atomium.png')
    );
  } else if (process.platform === 'win32') {
    [
      'atomium.sh',
      'atomium.js',
      'apm.cmd',
      'apm.sh',
      'file.ico',
      'folder.ico'
    ].forEach(file =>
      fs.copySync(
        path.join(CONFIG.repositoryRootPath, 'resources', 'win', file),
        path.join(bundledResourcesPath, 'cli', file)
      )
    );

    // Customize atomium.cmd for the channel-specific atomium.exe name (e.g. atomium-beta.exe)
    generateAtomiumCmdForChannel(bundledResourcesPath);
  }

  console.log(`Writing LICENSE.md to ${bundledResourcesPath}`);
  return getLicenseText().then(licenseText => {
    fs.writeFileSync(
      path.join(bundledResourcesPath, 'LICENSE.md'),
      licenseText
    );
  });
}

function setAtomiumHelperVersion(packagedAppPath) {
  const frameworksPath = path.join(packagedAppPath, 'Contents', 'Frameworks');
  const helperPListPath = path.join(
    frameworksPath,
    'Atomium Helper.app',
    'Contents',
    'Info.plist'
  );
  console.log(`Setting Atomium Helper Version for ${helperPListPath}`);
  // Electron's helper plists already contain these keys, so `Set` first and
  // fall back to `Add` (PlistBuddy exits non-zero when Add hits an existing key).
  const setPlistString = (key, value) => {
    const run = command =>
      childProcess.spawnSync('/usr/libexec/PlistBuddy', ['-c', command, helperPListPath], {
        stdio: 'ignore'
      }).status === 0;
    if (!run(`Set :${key} ${value}`)) run(`Add :${key} string ${value}`);
  };
  setPlistString('CFBundleVersion', CONFIG.appMetadata.version);
  setPlistString('CFBundleShortVersionString', CONFIG.appMetadata.version);
}

function chmodNodeFiles(packagedAppPath) {
  console.log(`Changing permissions for node files in ${packagedAppPath}`);
  childProcess.execSync(
    `find "${packagedAppPath}" -type f -name *.node -exec chmod a-x {} \\;`
  );
}

// The npm tarball of node-pty ships `spawn-helper` without the execute bit (or loses it when copied).
function chmodSpawnHelpers(packagedAppPath) {
  if (process.platform === 'win32') return;
  console.log(`Making node-pty spawn-helper executable in ${packagedAppPath}`);
  childProcess.execSync(
    `find "${packagedAppPath}" -type f -name spawn-helper -exec chmod a+x {} \\;`
  );
}

function buildAsarUnpackGlobExpression() {
  const unpack = [
    '*.node',
    'ctags-config',
    'ctags-darwin',
    'ctags-linux',
    'ctags-win32.exe',
    path.join('**', 'node_modules', 'spellchecker', '**'),
    // node-pty starts shells through a `spawn-helper` executable (no .node extension); it cannot run from inside
    // the archive, and without it every terminal fails with "posix_spawnp failed".
    path.join('**', 'node_modules', 'node-pty', 'prebuilds', '**'),
    path.join('**', 'node_modules', 'dugite', 'git', '**'),
    // The github package loads lib/renderer.html and lib/worker.js via file://
    // from app.asar.unpacked (see getPackageRoot() in github/lib/helpers.js),
    // so the whole package must be unpacked, not only bin/.
    path.join('**', 'node_modules', 'atomium-github', '**'),
    path.join('**', 'node_modules', 'vscode-ripgrep', 'bin', '**'),
    path.join('**', 'resources', 'atomium.png')
  ];

  return `{${unpack.join(',')}}`;
}

function getAppName() {
  if (process.platform === 'darwin') {
    return CONFIG.appName;
  } else if (process.platform === 'win32') {
    return CONFIG.channel === 'stable' ? 'atomium' : `atomium-${CONFIG.channel}`;
  } else {
    return 'atomium';
  }
}

async function runPackager(options) {
  // @electron/packager is ESM-only, so it has to be loaded with import().
  const { packager } = await import('@electron/packager');
  const packageOutputDirPaths = await packager(options);

  assert(
    packageOutputDirPaths.length === 1,
    'Generated more than one electron application!'
  );

  return renamePackagedAppDir(packageOutputDirPaths[0]);
}

function renamePackagedAppDir(packageOutputDirPath) {
  let packagedAppPath;
  if (process.platform === 'darwin') {
    const appBundleName = getAppName() + '.app';
    packagedAppPath = path.join(CONFIG.buildOutputPath, appBundleName);
    if (fs.existsSync(packagedAppPath)) fs.removeSync(packagedAppPath);
    fs.renameSync(
      path.join(packageOutputDirPath, appBundleName),
      packagedAppPath
    );
  } else if (process.platform === 'linux') {
    const appName =
      CONFIG.channel !== 'stable' ? `atomium-${CONFIG.channel}` : 'atomium';
    let architecture;
    if (HOST_ARCH === 'ia32') {
      architecture = 'i386';
    } else if (HOST_ARCH === 'x64') {
      architecture = 'amd64';
    } else {
      architecture = HOST_ARCH;
    }
    packagedAppPath = path.join(
      CONFIG.buildOutputPath,
      `${appName}-${CONFIG.appMetadata.version}-${architecture}`
    );
    if (fs.existsSync(packagedAppPath)) fs.removeSync(packagedAppPath);
    fs.renameSync(packageOutputDirPath, packagedAppPath);
  } else {
    packagedAppPath = path.join(CONFIG.buildOutputPath, CONFIG.appName);
    if (process.platform === 'win32' && HOST_ARCH !== 'ia32') {
      packagedAppPath += ` ${process.arch}`;
    }
    if (fs.existsSync(packagedAppPath)) fs.removeSync(packagedAppPath);
    fs.renameSync(packageOutputDirPath, packagedAppPath);
  }
  return packagedAppPath;
}

function generateAtomiumCmdForChannel(bundledResourcesPath) {
  const atomiumCmdTemplate = fs.readFileSync(
    path.join(CONFIG.repositoryRootPath, 'resources', 'win', 'atomium.cmd')
  );
  const atomiumCmdContents = template(atomiumCmdTemplate.toString())({
    atomiumExeName: CONFIG.executableName
  });
  fs.writeFileSync(
    path.join(bundledResourcesPath, 'cli', 'atomium.cmd'),
    atomiumCmdContents
  );
}
