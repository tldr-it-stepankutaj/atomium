if (typeof snapshotResult !== 'undefined') {
  snapshotResult.setGlobals(global, process, global, {}, console, require);
}

const startTime = Date.now();
const StartupTime = require('../startup-time');
StartupTime.setStartTime();

const path = require('path');
const fs = require('fs-plus');
const CSON = require('season');
const yargs = require('yargs');
const { app } = require('electron');

const args = yargs(process.argv)
  // Don't handle --help or --version here; they will be handled later.
  .help(false)
  .version(false)
  .alias('d', 'dev')
  .alias('t', 'test')
  .alias('r', 'resource-path').argv;

function isAtomiumRepoPath(repoPath) {
  let packageJsonPath = path.join(repoPath, 'package.json');
  if (fs.statSyncNoException(packageJsonPath)) {
    try {
      let packageJson = CSON.readFileSync(packageJsonPath);
      return packageJson.name === 'atomium';
    } catch (e) {
      return false;
    }
  }

  return false;
}

let resourcePath;
let devResourcePath;

if (args.resourcePath) {
  resourcePath = args.resourcePath;
  devResourcePath = resourcePath;
} else {
  const stableResourcePath = path.dirname(path.dirname(__dirname));
  const defaultRepositoryPath = path.join(
    app.getPath('home'),
    'github',
    'atomium'
  );

  if (process.env.ATOMIUM_DEV_RESOURCE_PATH) {
    devResourcePath = process.env.ATOMIUM_DEV_RESOURCE_PATH;
  } else if (isAtomiumRepoPath(process.cwd())) {
    devResourcePath = process.cwd();
  } else if (fs.statSyncNoException(defaultRepositoryPath)) {
    devResourcePath = defaultRepositoryPath;
  } else {
    devResourcePath = stableResourcePath;
  }

  if (args.dev || args.test || args.benchmark || args.benchmarkTest) {
    resourcePath = devResourcePath;
  } else {
    resourcePath = stableResourcePath;
  }
}

// In a source checkout (dev mode, tests) the app is TypeScript that has not
// been compiled yet, so install the require hook that compiles it on the fly.
// The packaged app only contains compiled JavaScript and skips this.
if (fs.statSyncNoException(path.join(resourcePath, 'src', 'main-process', 'start.ts'))) {
  const CompileCache = require(path.join(resourcePath, 'src', 'compile-cache'));
  CompileCache.setAtomiumHomeDirectory(
    process.env.ATOMIUM_HOME || path.join(app.getPath('home'), '.atomium')
  );
  CompileCache.install(resourcePath, require);
}

const start = require(path.join(resourcePath, 'src', 'main-process', 'start'));
start(resourcePath, devResourcePath, startTime);
