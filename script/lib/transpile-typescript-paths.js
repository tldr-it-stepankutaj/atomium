'use strict';

// Compiles every .ts/.tsx file of the app (src, spec helpers and bundled
// packages) in the intermediate app directory to .js and removes the source,
// so the packaged app (and the V8 startup snapshot) only ever sees JavaScript.

const CompileCache = require('../../src/compile-cache');
const fs = require('fs');
const glob = require('./glob-compat');
const path = require('path');

const CONFIG = require('../config');

module.exports = function() {
  console.log(`Transpiling TypeScript paths in ${CONFIG.intermediateAppPath}`);
  for (const tsPath of getPathsToTranspile()) {
    transpileTypeScriptPath(tsPath);
  }
};

function getPathsToTranspile() {
  const root = CONFIG.intermediateAppPath;
  let paths = [];
  paths = paths.concat(
    glob.sync(path.join(root, 'src', '**', '*.@(ts|tsx)'), { nodir: true })
  );
  paths = paths.concat(
    glob.sync(path.join(root, 'spec', '*.@(ts|tsx)'), { nodir: true })
  );
  for (const packageName of Object.keys(CONFIG.appMetadata.packageDependencies)) {
    paths = paths.concat(
      glob.sync(
        path.join(root, 'node_modules', packageName, '**', '*.@(ts|tsx)'),
        {
          ignore: [
            path.join(root, 'node_modules', packageName, 'spec', '**'),
            path.join(root, 'node_modules', packageName, 'node_modules', '**'),
            '**/*.d.ts'
          ],
          nodir: true
        }
      )
    );
  }
  return paths;
}

function transpileTypeScriptPath(tsPath) {
  const jsPath = tsPath.replace(/\.tsx?$/, '.js');
  fs.writeFileSync(
    jsPath,
    CompileCache.addPathToCache(tsPath, CONFIG.atomiumHomeDirPath)
  );
  fs.unlinkSync(tsPath);
}
