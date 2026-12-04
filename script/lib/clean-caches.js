'use strict';

const fs = require('fs-extra');
const os = require('os');
const path = require('path');

const CONFIG = require('../config');

module.exports = function() {
  const cachePaths = [
    path.join(CONFIG.repositoryRootPath, 'electron'),
    path.join(CONFIG.atomiumHomeDirPath, '.node-gyp'),
    path.join(CONFIG.atomiumHomeDirPath, 'storage'),
    path.join(CONFIG.atomiumHomeDirPath, '.apm'),
    path.join(CONFIG.atomiumHomeDirPath, '.npm'),
    path.join(CONFIG.atomiumHomeDirPath, 'compile-cache'),
    path.join(CONFIG.atomiumHomeDirPath, 'snapshot-cache'),
    path.join(CONFIG.atomiumHomeDirPath, 'atom-shell'),
    path.join(CONFIG.atomiumHomeDirPath, 'electron'),
    path.join(os.tmpdir(), 'atomium-build'),
    path.join(os.tmpdir(), 'atomium-cached-atomium-shells')
  ];

  for (let path of cachePaths) {
    console.log(`Cleaning ${path}`);
    fs.removeSync(path);
  }
};
