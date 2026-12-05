'use strict';

// Signs the packaged app with a "Developer ID Application" certificate
// (hardened runtime + secure timestamp, which notarization requires).
// Uses the system `codesign`; no npm dependencies.
//
// Environment:
//   ATOMIUM_MAC_SIGN_IDENTITY        certificate name or SHA-1 (default "Developer ID Application")
//   ATOMIUM_MAC_CODE_SIGNING_KEYCHAIN  keychain holding the certificate (default: search list)

const fs = require('fs');
const path = require('path');
const spawnSync = require('./spawn-sync');

const CONFIG = require('../config');

const entitlementsPath = path.join(
  CONFIG.repositoryRootPath,
  'resources',
  'mac',
  'entitlements.plist'
);

const MACHO_MAGIC = new Set([
  0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe, 0xbebafeca
]);

function isMachO(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buffer = Buffer.alloc(4);
    if (fs.readSync(fd, buffer, 0, 4, 0) < 4) return false;
    return MACHO_MAGIC.has(buffer.readUInt32BE(0));
  } catch (error) {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

// Everything that needs its own signature: nested bundles (.app, .framework) and
// Mach-O files (executables, dylibs, .node addons). Symlinks are never followed.
function collectSignables(root) {
  const found = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (/\.(app|framework|xpc|appex)$/.test(entry.name)) found.push(full);
        walk(full);
      } else if (entry.isFile() && isMachO(full)) {
        found.push(full);
      }
    }
  })(root);
  return found;
}

function codesign(target, { entitlements = true } = {}) {
  const args = [
    '--force',
    '--timestamp',
    '--options',
    'runtime',
    '--sign',
    process.env.ATOMIUM_MAC_SIGN_IDENTITY || 'Developer ID Application'
  ];
  if (process.env.ATOMIUM_MAC_CODE_SIGNING_KEYCHAIN) {
    args.push('--keychain', process.env.ATOMIUM_MAC_CODE_SIGNING_KEYCHAIN);
  }
  if (entitlements) args.push('--entitlements', entitlementsPath);
  args.push(target);
  spawnSync('codesign', args, { stdio: 'inherit' });
}

function signApp(packagedAppPath) {
  console.log(`Code-signing application at ${packagedAppPath}`);
  // Deepest paths first, so every container is signed after its contents.
  const targets = collectSignables(packagedAppPath).sort(
    (a, b) => b.split(path.sep).length - a.split(path.sep).length
  );
  for (const target of targets) codesign(target);
  codesign(packagedAppPath);
  spawnSync(
    'codesign',
    ['--verify', '--deep', '--strict', '--verbose=2', packagedAppPath],
    { stdio: 'inherit' }
  );
  console.log('Application signing complete');
}

// Signs a disk image (no entitlements, no hardened runtime needed on a .dmg).
function signFile(file) {
  console.log(`Code-signing ${file}`);
  const args = [
    '--force',
    '--timestamp',
    '--sign',
    process.env.ATOMIUM_MAC_SIGN_IDENTITY || 'Developer ID Application'
  ];
  if (process.env.ATOMIUM_MAC_CODE_SIGNING_KEYCHAIN) {
    args.push('--keychain', process.env.ATOMIUM_MAC_CODE_SIGNING_KEYCHAIN);
  }
  args.push(file);
  spawnSync('codesign', args, { stdio: 'inherit' });
}

module.exports = async function(packagedAppPath) {
  signApp(packagedAppPath);
};
module.exports.signFile = signFile;
