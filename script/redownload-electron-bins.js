// Makes sure electron-mksnapshot holds the binaries of exactly the Electron
// version in ../package.json (its own version only follows the latest patch).
const { spawnSync } = require('child_process');

const electronVersion = require('./config').appMetadata.electronVersion;

if (process.env.ELECTRON_CUSTOM_VERSION !== electronVersion) {
  process.env.ELECTRON_CUSTOM_VERSION = electronVersion;
  const downloadMksnapshotPath = require.resolve(
    'electron-mksnapshot/download-mksnapshot.js'
  );
  const result = spawnSync('node', [downloadMksnapshotPath], {
    encoding: 'utf8'
  });
  if (result.status !== 0) {
    console.error(
      `Re-downloading mksnapshot for Electron ${electronVersion} failed:\n${result.stderr}`
    );
    process.exit(1);
  }
}
