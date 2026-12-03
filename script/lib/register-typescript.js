'use strict';

// Lets the (plain JavaScript) build scripts `require()` TypeScript files from
// `src/` by compiling them on the fly with the same esbuild-based transpiler
// the app uses (src/typescript.js). Safe to require more than once.

const fs = require('fs');
const typescript = require('../../src/typescript');

for (const ext of ['.ts', '.tsx']) {
  if (!require.extensions[ext]) {
    require.extensions[ext] = function(module, filename) {
      module._compile(
        typescript.compile(fs.readFileSync(filename, 'utf8'), filename),
        filename
      );
    };
  }
}
