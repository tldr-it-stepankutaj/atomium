'use strict';

// Transpiler for .ts/.tsx files (and, via ./babel, for legacy "use babel"
// JavaScript). It uses esbuild: fast, current, and it understands TypeScript,
// JSX (including `/** @jsx etch.dom */` pragmas) and ES modules -> CommonJS.
// Type *checking* is done separately with `tsc --noEmit` (see tsconfig.json).
//
// This file is part of the plain-JS bootstrap set (it runs before the
// TypeScript require hook exists), so it must stay JavaScript.

const crypto = require('crypto');
const path = require('path');

const defaultOptions = {
  format: 'cjs',
  // electron-link (V8 snapshot) parses with an old parser, so avoid newer syntax.
  target: 'es2019',
  sourcemap: 'inline',
  sourcesContent: true,
  logLevel: 'silent'
};

let esbuild = null;
let versionDir = null;

function loaderFor(filePath) {
  switch (path.extname(filePath)) {
    case '.tsx':
      return 'tsx';
    case '.ts':
      return 'ts';
    default:
      return 'jsx';
  }
}

exports.shouldCompile = function() {
  return true;
};

exports.getCachePath = function(sourceCode, filePath) {
  if (versionDir == null) {
    const version = require('esbuild/package.json').version;
    versionDir = path.join(
      'ts',
      crypto
        .createHash('sha1')
        .update('esbuild\0' + version + '\0' + JSON.stringify(defaultOptions))
        .digest('hex')
    );
  }

  return path.join(
    versionDir,
    crypto
      .createHash('sha1')
      .update(filePath ? loaderFor(filePath) : '', 'utf8')
      .update('\0v3\0', 'utf8')
      .update(sourceCode, 'utf8')
      .digest('hex') + '.js'
  );
};

exports.compile = function(sourceCode, filePath) {
  if (!esbuild) esbuild = require('esbuild');

  if (process.platform === 'win32') {
    filePath = 'file:///' + path.resolve(filePath).replace(/\\/g, '/');
  }

  // Drop the legacy pragma so the compiled output is not recompiled on load.
  sourceCode = sourceCode.replace(
    /^(\/\*\* @babel \*\/|"use babel"|'use babel');?/,
    ''
  );

  const code = esbuild.transformSync(
    sourceCode,
    Object.assign({}, defaultOptions, {
      loader: loaderFor(filePath),
      sourcefile: filePath
    })
  ).code;

  // Babel 5 semantics that Atomium packages rely on: a module whose only export
  // is `default` is what `require()` returns (`module.exports = default`).
  const interop =
    '\n;if (module.exports && module.exports.default && ' +
    "Object.keys(module.exports).join() === 'default') " +
    'module.exports = module.exports.default;\n';
  const mapIndex = code.lastIndexOf('//# sourceMappingURL=');
  return mapIndex === -1
    ? code + interop
    : code.slice(0, mapIndex) + interop + code.slice(mapIndex);
};
