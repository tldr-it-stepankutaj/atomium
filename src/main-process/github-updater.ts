// @ts-nocheck
// Updates Atomium from GitHub Releases. It has the same shape as Electron's `autoUpdater` (an EventEmitter with
// `checkForUpdates` and `quitAndInstall`), so AutoUpdateManager, the menu and the renderer work unchanged.
//
//   check    GET <releasesApiUrl> (the latest published, non-prerelease release) and compare its tag with `version`;
//            a newer one is announced with 'update-found' (nothing is downloaded yet)
//   download `downloadUpdate()`, started when the user accepts: downloads the asset for this platform (macOS:
//            `atomium-<v>-mac-<arch>.zip`, Windows: `AtomiumSetup-<v>-<arch>.exe`), verifies it against the release's
//            SHA256SUMS.txt and on macOS unpacks it next to the current app. Emits 'progress' events meanwhile.
//   install  `startInstall()`: macOS: a detached shell script waits for this process to exit, swaps the .app bundle
//            and reopens it; Windows: runs the downloaded Squirrel setup. The caller then exits the app.
//            Where Atomium cannot replace itself (Linux packages, a read-only install location) the update is
//            "manual": `quitAndInstall` opens the release page instead.
const { EventEmitter } = require('events');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable } = require('stream');
const { execFile, spawn } = require('child_process');

function parseVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(
    String(version).trim()
  );
  if (!match) return null;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? match[4].split('.') : []
  };
}

// Semver precedence: returns a negative number, 0 or a positive number; 0 when either side is not a version.
function compareVersions(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) {
    if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  }
  if (!x.pre.length && !y.pre.length) return 0;
  if (!x.pre.length) return 1;
  if (!y.pre.length) return -1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pNum = /^\d+$/.test(p);
    const qNum = /^\d+$/.test(q);
    if (pNum && qNum) {
      if (Number(p) !== Number(q)) return Number(p) - Number(q);
    } else if (pNum !== qNum) {
      return pNum ? -1 : 1;
    } else if (p !== q) {
      return p < q ? -1 : 1;
    }
  }
  return 0;
}

// Parses `sha256sum` output ("<hash>  <file>") into a Map of file name -> lowercase hash.
function parseChecksums(text) {
  const sums = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/.exec(line);
    if (match) sums.set(match[2], match[1].toLowerCase());
  }
  return sums;
}

// The release asset that updates this platform, or null when it cannot be installed automatically.
function pickAsset(assets, platform, arch) {
  let pattern;
  if (platform === 'darwin') pattern = new RegExp(`^atomium-.+-mac-${arch}\\.zip$`);
  else if (platform === 'win32') pattern = new RegExp(`^AtomiumSetup-.+-${arch}\\.exe$`);
  else return null;
  return (assets || []).find(asset => pattern.test(asset.name)) || null;
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    execFile(command, args, (error, stdout, stderr) => {
      if (error) reject(new Error(`${command} failed: ${stderr || error.message}`));
      else resolve(stdout);
    });
  });
}

const MAC_SWAP_SCRIPT = `#!/bin/sh
# Waits for Atomium to exit, swaps the app bundle and reopens it.
PID="$1"; NEW="$2"; OLD="$3"; STAGE="$4"
LOG="\${TMPDIR:-/tmp}/atomium-update.log"
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }
log "waiting for $PID to exit; $NEW -> $OLD"
i=0
while kill -0 "$PID" 2>/dev/null; do
  i=$((i + 1))
  if [ "$i" -gt 300 ]; then
    log "process $PID did not exit within 60 s, keeping the current version"
    rm -rf "$STAGE"
    open "$OLD"
    exit 1
  fi
  sleep 0.2
done
BACKUP="$STAGE/previous.app"
if mv "$OLD" "$BACKUP" && mv "$NEW" "$OLD"; then
  log "swapped"
  rm -rf "$STAGE"
else
  log "swap failed, restoring the previous version"
  if [ -d "$BACKUP" ] && [ ! -d "$OLD" ]; then mv "$BACKUP" "$OLD"; fi
  rm -rf "$STAGE"
fi
open "$OLD"
`;

class GitHubUpdater extends EventEmitter {
  constructor({
    apiUrl,
    version,
    platform = process.platform,
    arch = process.arch,
    execPath = process.execPath,
    downloadDir = path.join(os.tmpdir(), 'atomium-update'),
    fetchImpl = (...args) => fetch(...args),
    quitApp = () => require('electron').app.quit(),
    openExternal = url => require('electron').shell.openExternal(url)
  }) {
    super();
    Object.assign(this, {
      apiUrl,
      version,
      platform,
      arch,
      execPath,
      downloadDir,
      fetchImpl,
      quitApp,
      openExternal
    });
    this.busy = false;
    this.pending = null;
    // True when the update cannot be installed automatically and `quitAndInstall` opens `releaseUrl` instead.
    this.manual = false;
    this.releaseUrl = null;
    this.available = null;
    this.downloading = null;
  }

  setFeedURL() {}

  async checkForUpdates() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.check();
    } catch (error) {
      this.emit('error', error, error.message);
    } finally {
      this.busy = false;
    }
  }

  async check() {
    this.emit('checking-for-update');
    const release = await this.getJson(this.apiUrl);
    if (!release || release.draft || release.prerelease || !release.tag_name) {
      this.emit('update-not-available');
      return;
    }
    const latest = String(release.tag_name).replace(/^v/, '');
    if (compareVersions(latest, this.version) <= 0) {
      this.emit('update-not-available');
      return;
    }

    this.releaseUrl = release.html_url;
    const notes = release.body || '';
    const asset = pickAsset(release.assets, this.platform, this.arch);
    if (!asset) return this.offerManualUpdate(latest, notes);

    // The download starts only when the user accepts (`downloadUpdate`).
    this.available = { version: latest, notes, asset, release };
    this.emit('update-found', {}, notes, latest);
  }

  // Downloads, verifies and unpacks the update found by `check`, reporting 'progress' events:
  //   { phase: 'downloading' | 'verifying' | 'unpacking' | 'installing', received, total, version }
  // Resolves when `startInstall` can be called. Calls made while one is running share its promise.
  downloadUpdate() {
    if (this.downloading) return this.downloading;
    this.downloading = this.runDownload().finally(() => {
      this.downloading = null;
    });
    return this.downloading;
  }

  async runDownload() {
    const found = this.available;
    if (!found) throw new Error('There is no update to install');
    const { version, asset, release } = found;
    if (this.pending && this.pending.version === version && this.pending.kind) return this.pending;

    const progress = (phase, received = 0, total = 0) =>
      this.emit('progress', { phase, received, total, version });

    progress('downloading', 0, asset.size || 0);
    const sums = await this.getChecksums(release);
    const file = await this.download(asset, sums, (received, total) => progress('downloading', received, total));
    progress('verifying');
    if (this.platform === 'darwin') progress('unpacking');
    const prepared = await this.prepare(file);
    if (!prepared) {
      this.manual = true;
      this.pending = { version };
      throw new Error('This installation cannot update itself. Download the new version from the releases page.');
    }
    progress('installing');
    this.pending = { version, ...prepared };
    this.manual = false;
    return this.pending;
  }

  offerManualUpdate(version, notes) {
    this.manual = true;
    this.pending = { version };
    this.emit('update-downloaded', {}, notes, version);
  }

  async getJson(url) {
    const response = await this.fetchImpl(url, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': `Atomium/${this.version}`
      }
    });
    if (response.status === 404) return null; // no published release yet
    if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
    return response.json();
  }

  async getChecksums(release) {
    const asset = (release.assets || []).find(a => a.name === 'SHA256SUMS.txt');
    if (!asset) throw new Error('The release has no SHA256SUMS.txt, refusing to install an unverified update');
    const response = await this.fetchImpl(asset.browser_download_url, {
      headers: { 'user-agent': `Atomium/${this.version}` }
    });
    if (!response.ok) throw new Error(`SHA256SUMS.txt answered HTTP ${response.status}`);
    return parseChecksums(await response.text());
  }

  async download(asset, sums, onProgress = () => {}) {
    const expected = sums.get(asset.name);
    if (!expected) throw new Error(`SHA256SUMS.txt has no entry for ${asset.name}`);

    fs.rmSync(this.downloadDir, { recursive: true, force: true });
    fs.mkdirSync(this.downloadDir, { recursive: true });
    const target = path.join(this.downloadDir, asset.name);

    const response = await this.fetchImpl(asset.browser_download_url, {
      headers: { 'user-agent': `Atomium/${this.version}` }
    });
    if (!response.ok || !response.body) {
      throw new Error(`Downloading ${asset.name} answered HTTP ${response.status}`);
    }

    const total = Number(response.headers && response.headers.get && response.headers.get('content-length')) || asset.size || 0;
    let received = 0;
    const hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(target);
    try {
      for await (const chunk of Readable.fromWeb(response.body)) {
        hash.update(chunk);
        received += chunk.length;
        onProgress(received, total);
        if (!out.write(chunk)) await new Promise(resolve => out.once('drain', resolve));
      }
      await new Promise((resolve, reject) => out.end(error => (error ? reject(error) : resolve())));
    } catch (error) {
      out.destroy();
      throw error;
    }

    const actual = hash.digest('hex');
    if (actual !== expected) {
      fs.rmSync(target, { force: true });
      throw new Error(`Checksum mismatch for ${asset.name}: expected ${expected}, got ${actual}`);
    }
    return target;
  }

  // Returns what `quitAndInstall` needs, or null when this install cannot replace itself.
  async prepare(file) {
    if (this.platform === 'win32') return { kind: 'win32', file };
    if (this.platform !== 'darwin') return null;

    // .../Atomium.app/Contents/MacOS/Atomium -> .../Atomium.app
    const bundle = path.resolve(this.execPath, '..', '..', '..');
    if (!bundle.endsWith('.app')) return null;
    const parent = path.dirname(bundle);
    try {
      fs.accessSync(parent, fs.constants.W_OK);
      fs.accessSync(bundle, fs.constants.W_OK);
    } catch (error) {
      return null; // for example a read-only disk image or a folder owned by another user
    }

    // Unpack on the same volume as the app so that the swap is a rename.
    const stage = path.join(parent, `.atomium-update-${process.pid}`);
    fs.rmSync(stage, { recursive: true, force: true });
    fs.mkdirSync(stage);
    try {
      await run('/usr/bin/ditto', ['-x', '-k', file, stage]);
      const app = fs.readdirSync(stage).find(name => name.endsWith('.app'));
      if (!app || !fs.existsSync(path.join(stage, app, 'Contents', 'MacOS'))) {
        throw new Error('The downloaded archive does not contain an application');
      }
      return { kind: 'darwin', stage, newApp: path.join(stage, app), bundle };
    } catch (error) {
      fs.rmSync(stage, { recursive: true, force: true });
      throw error;
    }
  }

  // Starts the helper that replaces and reopens the app after this process exits. Returns false when there is
  // nothing that can be installed automatically (the caller should open the release page instead).
  startInstall() {
    const pending = this.pending;
    if (this.manual || !pending || !pending.kind) return false;

    if (pending.kind === 'darwin') {
      const script = path.join(os.tmpdir(), `atomium-update-${process.pid}.sh`);
      fs.writeFileSync(script, MAC_SWAP_SCRIPT, { mode: 0o755 });
      spawn('/bin/sh', [script, String(process.pid), pending.newApp, pending.bundle, pending.stage], {
        detached: true,
        stdio: 'ignore'
      }).unref();
    } else if (pending.kind === 'win32') {
      spawn(pending.file, [], { detached: true, stdio: 'ignore' }).unref();
    }
    return true;
  }

  quitAndInstall() {
    if (!this.startInstall()) {
      if (this.releaseUrl) this.openExternal(this.releaseUrl);
      return;
    }
    this.quitApp();
  }
}

module.exports = GitHubUpdater;
module.exports.compareVersions = compareVersions;
module.exports.parseChecksums = parseChecksums;
module.exports.pickAsset = pickAsset;
