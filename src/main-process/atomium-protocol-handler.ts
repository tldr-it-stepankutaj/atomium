// @ts-nocheck
const { protocol } = require('electron');
const fs = require('fs-plus');
const path = require('path');

// Handles requests with 'atomium' protocol.
//
// It's created by {AtomiumApplication} upon instantiation and is used to create a
// custom resource loader for 'atomium://' URLs.
//
// The following directories are searched in order:
//   * ~/.atomium/assets
//   * ~/.atomium/dev/packages (unless in safe mode)
//   * ~/.atomium/packages
//   * RESOURCE_PATH/node_modules
//
module.exports = class AtomiumProtocolHandler {
  constructor(resourcePath, safeMode) {
    this.loadPaths = [];

    if (!safeMode) {
      this.loadPaths.push(path.join(process.env.ATOMIUM_HOME, 'dev', 'packages'));
      this.loadPaths.push(path.join(resourcePath, 'packages'));
    }

    this.loadPaths.push(path.join(process.env.ATOMIUM_HOME, 'packages'));
    this.loadPaths.push(path.join(resourcePath, 'node_modules'));

    this.registerAtomiumProtocol();
  }

  // Creates the 'atomium' custom protocol handler.
  registerAtomiumProtocol() {
    protocol.registerFileProtocol('atomium', (request, callback) => {
      const relativePath = path.normalize(request.url.substr('atomium://'.length));

      let filePath;
      if (relativePath.indexOf('assets/') === 0) {
        const assetsPath = path.join(process.env.ATOMIUM_HOME, relativePath);
        const stat = fs.statSyncNoException(assetsPath);
        if (stat && stat.isFile()) filePath = assetsPath;
      }

      if (!filePath) {
        // Bundled packages are installed as `atomium-<name>`, so also try
        // that folder for URLs written as atomium://<name>/...
        const parts = relativePath.split(path.sep);
        const candidates = [relativePath];
        if (parts[0] && !parts[0].startsWith('atomium-')) {
          candidates.push(['atomium-' + parts[0], ...parts.slice(1)].join(path.sep));
        }
        search: for (let candidate of candidates) {
          for (let loadPath of this.loadPaths) {
            const candidatePath = path.join(loadPath, candidate);
            const stat = fs.statSyncNoException(candidatePath);
            filePath = candidatePath;
            if (stat && stat.isFile()) break search;
          }
        }
      }

      callback(filePath);
    });
  }
};
