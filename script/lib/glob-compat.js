'use strict';

// glob >= 9 treats a backslash as an escape character, so patterns built with
// `path.join` (backslashes on Windows) match nothing. `windowsPathsNoEscape`
// makes backslashes path separators again; every build script uses this wrapper.
const glob = require('glob');

const withDefaults = options => Object.assign({ windowsPathsNoEscape: true }, options);

module.exports = Object.assign({}, glob, {
  sync: (pattern, options) => glob.sync(pattern, withDefaults(options)),
  glob: (pattern, options) => glob.glob(pattern, withDefaults(options))
});
