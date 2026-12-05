'use strict';

// Notarizes with Apple (`xcrun notarytool`) and staples the ticket, so the app
// opens without a warning, also offline. No npm dependencies.
//
// Environment: AC_USER (Apple ID), AC_PASSWORD (app-specific password), AC_TEAM_ID.

const fs = require('fs');
const os = require('os');
const path = require('path');
const spawnSync = require('./spawn-sync');

function credentials() {
  const { AC_USER, AC_PASSWORD, AC_TEAM_ID } = process.env;
  if (!AC_USER || !AC_PASSWORD || !AC_TEAM_ID) return null;
  return ['--apple-id', AC_USER, '--password', AC_PASSWORD, '--team-id', AC_TEAM_ID];
}

function submit(file) {
  spawnSync(
    'xcrun',
    ['notarytool', 'submit', file, ...credentials(), '--wait', '--timeout', '60m'],
    { stdio: 'inherit' }
  );
}

function staple(target) {
  spawnSync('xcrun', ['stapler', 'staple', target], { stdio: 'inherit' });
  spawnSync('xcrun', ['stapler', 'validate', target], { stdio: 'inherit' });
}

// Notarizes a .dmg (or .pkg) directly and staples it.
function notarizeFile(file) {
  if (!credentials()) {
    console.log('Skipping notarization: AC_USER, AC_PASSWORD or AC_TEAM_ID is not set'.gray);
    return;
  }
  console.log(`Notarizing ${file}`);
  submit(file);
  staple(file);
}

module.exports = async function(packagedAppPath) {
  if (!credentials()) {
    console.log('Skipping notarization: AC_USER, AC_PASSWORD or AC_TEAM_ID is not set'.gray);
    return;
  }
  console.log(`Notarizing application at ${packagedAppPath}`);
  const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atomium-notarize-')), 'app.zip');
  try {
    spawnSync('ditto', ['-c', '-k', '--keepParent', packagedAppPath, zip], { stdio: 'inherit' });
    submit(zip);
  } finally {
    fs.rmSync(path.dirname(zip), { recursive: true, force: true });
  }
  staple(packagedAppPath);
};
module.exports.notarizeFile = notarizeFile;
