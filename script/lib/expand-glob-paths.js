'use strict';

const glob = require('./glob-compat');

module.exports = function(globPaths) {
  return Promise.all(globPaths.map(g => expandGlobPath(g))).then(paths =>
    paths.reduce((a, b) => a.concat(b), [])
  );
};

function expandGlobPath(globPath) {
  // glob >= 9 is promise based (no callback form)
  return glob.glob(globPath);
}
