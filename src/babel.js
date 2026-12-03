'use strict';

// Legacy support for packages that opt in to transpilation with a
// `'use babel'` / `/** @babel */` pragma. Babel 5 is gone; such files are now
// transpiled by the same esbuild-based transpiler used for TypeScript. Flow
// type annotations (`@flow`) are NOT supported any more.

const typescript = require('./typescript');

const PREFIXES = ['/** @babel */', '"use babel"', "'use babel'"];

const PREFIX_LENGTH = Math.max.apply(
  Math,
  PREFIXES.map(function(prefix) {
    return prefix.length;
  })
);

exports.shouldCompile = function(sourceCode) {
  const start = sourceCode.substr(0, PREFIX_LENGTH);
  return PREFIXES.some(function(prefix) {
    return start.indexOf(prefix) === 0;
  });
};

exports.getCachePath = function(sourceCode, filePath) {
  return typescript.getCachePath(sourceCode, filePath || 'file.js');
};

exports.compile = typescript.compile;
