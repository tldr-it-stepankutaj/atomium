'use strict';

// "Lint" for the TypeScript code base: run the compiler in --noEmit mode and
// report its diagnostics in the same shape the other linters use.
// Files still carrying `// @ts-nocheck` are skipped by the compiler; remove the
// pragma from a file to opt it in to checking.

const path = require('path');
const { spawn } = require('child_process');

const CONFIG = require('../config');

module.exports = async function() {
  return new Promise((resolve, reject) => {
    const bin = process.platform === 'win32' ? 'tsc.cmd' : 'tsc';
    const tsc = spawn(
      path.join('script', 'node_modules', '.bin', bin),
      ['--noEmit', '--pretty', 'false', '-p', 'tsconfig.json'],
      { cwd: CONFIG.repositoryRootPath }
    );

    let output = '';
    tsc.stdout.on('data', data => (output += data.toString()));
    tsc.stderr.on('data', data => (output += data.toString()));
    tsc.on('error', error => reject(error));
    tsc.on('close', () => {
      const errors = [];
      const diagnostic = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/;
      for (const line of output.split('\n')) {
        const match = diagnostic.exec(line);
        if (match) {
          errors.push({
            path: path.resolve(CONFIG.repositoryRootPath, match[1]),
            lineNumber: Number(match[2]),
            rule: match[3],
            message: match[4]
          });
        }
      }
      resolve(errors);
    });
  });
};
