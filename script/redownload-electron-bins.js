// Makes sure electron-mksnapshot holds the binaries of exactly the Electron
// version in ../package.json (its own version only follows the latest patch).
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const electronVersion = require('./config').appMetadata.electronVersion;

const downloadMksnapshotPath = require.resolve(
  'electron-mksnapshot/download-mksnapshot.js'
);
const packageDir = path.dirname(downloadMksnapshotPath);
// install-script-dependencies.js exports ELECTRON_CUSTOM_VERSION before `npm ci`,
// so the variable cannot tell whether the binaries were downloaded already; a
// marker file next to them does.
const versionMarker = path.join(packageDir, 'bin', '.electron-version');
const downloaded =
  fs.existsSync(versionMarker) &&
  fs.readFileSync(versionMarker, 'utf8').trim() === electronVersion;

if (!downloaded) {
  main();
}

async function main() {
  process.env.ELECTRON_CUSTOM_VERSION = electronVersion;
  const result = spawnSync('node', [downloadMksnapshotPath], {
    encoding: 'utf8'
  });
  if (result.status !== 0) {
    console.error(
      `Re-downloading mksnapshot for Electron ${electronVersion} failed:\n${result.stderr}`
    );
    process.exit(1);
  }
  await repairIncompleteExtraction(packageDir);
  fs.mkdirSync(path.dirname(versionMarker), { recursive: true });
  fs.writeFileSync(versionMarker, electronVersion);
}

// Node 26 can extract only part of the archive (the `mksnapshot` binary alone,
// without `mksnapshot_args`, `v8_context_snapshot_generator`, ...), which makes
// mksnapshot fail later with a bare "Error running mksnapshot". When that
// happens, unpack the cached archive again with the system tool.
async function repairIncompleteExtraction(packageDir) {
  const binDir = path.join(packageDir, 'bin');
  if (fs.existsSync(path.join(binDir, 'mksnapshot_args'))) return;

  const zipName = `mksnapshot-v${electronVersion}-${process.platform}-${process.arch}.zip`;
  const cacheRoots = [
    process.env.ELECTRON_CACHE,
    path.join(os.homedir(), 'Library', 'Caches', 'electron'),
    path.join(os.homedir(), '.cache', 'electron'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'electron', 'Cache')
  ].filter(Boolean);

  const candidates = [];
  for (const root of cacheRoots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root)) {
      const zip = path.join(root, entry, zipName);
      if (fs.existsSync(zip)) candidates.push(zip);
    }
  }

  // The Electron cache may be somewhere unexpected (e.g. on Windows runners):
  // fetch the release asset directly instead.
  if (candidates.length === 0) {
    const url = `https://github.com/electron/electron/releases/download/v${electronVersion}/${zipName}`;
    const downloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mksnapshot-'));
    const zip = path.join(downloadDir, zipName);
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Downloading ${url} failed: HTTP ${response.status}`);
      process.exit(1);
    }
    fs.writeFileSync(zip, Buffer.from(await response.arrayBuffer()));
    candidates.push(zip);
  }

  for (const zip of candidates) {
    fs.rmSync(binDir, { recursive: true, force: true });
    fs.mkdirSync(binDir, { recursive: true });
    // Windows ships bsdtar, which reads zip archives; Git's GNU tar (first in
    // PATH under bash) does not.
    const tool = process.platform === 'win32'
      ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
      : 'unzip';
    const args = process.platform === 'win32' ? ['-xf', zip, '-C', binDir] : ['-q', '-o', zip, '-d', binDir];
    const unpacked = spawnSync(tool, args, { encoding: 'utf8' });
    if (unpacked.status === 0 && fs.existsSync(path.join(binDir, 'mksnapshot_args'))) {
      for (const name of ['mksnapshot', 'v8_context_snapshot_generator']) {
        try { fs.chmodSync(path.join(binDir, name), 0o755); } catch (error) {}
      }
      return;
    }
  }
  console.error(`mksnapshot for Electron ${electronVersion} is incomplete and could not be repaired (${zipName} could not be extracted).`);
  process.exit(1);
}
