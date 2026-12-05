'use strict';

// apm's `bin/node` is a symlink to the Node of the build machine. Inside a
// distributed app it dangles (and a symlink pointing outside the bundle makes
// `codesign` fail with "invalid destination for symbolic link in bundle").
// Replace it with a wrapper that runs the bundled Electron as plain Node.

const fs = require('fs');
const path = require('path');

module.exports = function(packagedAppPath) {
  const nodePath = path.join(packagedAppPath, 'Contents', 'Resources', 'app', 'apm', 'bin', 'node');
  let stat;
  try {
    stat = fs.lstatSync(nodePath);
  } catch (error) {
    return;
  }
  if (!stat.isSymbolicLink()) return;

  const macosDir = path.join(packagedAppPath, 'Contents', 'MacOS');
  const executable = fs.readdirSync(macosDir)[0];
  console.log(`Replacing apm's node symlink with an Electron-as-node wrapper`);
  fs.unlinkSync(nodePath);
  fs.writeFileSync(
    nodePath,
    `#!/bin/sh\ndir="$(cd "$(dirname "$0")" && pwd)"\nELECTRON_RUN_AS_NODE=1 exec "$dir/../../../../MacOS/${executable}" "$@"\n`,
    { mode: 0o755 }
  );
};
