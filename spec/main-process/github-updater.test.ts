// @ts-nocheck
const { assert } = require('chai');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const GitHubUpdater = require('../../src/main-process/github-updater');
const { compareVersions, parseChecksums, pickAsset } = GitHubUpdater;

describe('GitHubUpdater', () => {
  describe('compareVersions', () => {
    it('orders versions by semver precedence', () => {
      assert.isAbove(compareVersions('1.0.1', '1.0.0'), 0);
      assert.isBelow(compareVersions('1.0.0', '1.2.0'), 0);
      assert.isAbove(compareVersions('v2.0.0', '1.9.9'), 0);
      assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
    });

    it('ranks prereleases below the release', () => {
      assert.isBelow(compareVersions('1.0.0-rc1', '1.0.0'), 0);
      assert.isBelow(compareVersions('1.0.0-dev', '1.0.0'), 0);
      assert.isBelow(compareVersions('1.0.0-rc1', '1.0.0-rc2'), 0);
      assert.isBelow(compareVersions('1.0.0-rc.2', '1.0.0-rc.10'), 0);
    });

    it('reports no difference for something that is not a version', () => {
      assert.equal(compareVersions('nightly', '1.0.0'), 0);
    });
  });

  describe('parseChecksums', () => {
    it('reads sha256sum output', () => {
      const hash = 'a'.repeat(64);
      const sums = parseChecksums(`${hash}  atomium-1.0.1-mac-arm64.zip\n${'B'.repeat(64)} *other.exe\n`);
      assert.equal(sums.get('atomium-1.0.1-mac-arm64.zip'), hash);
      assert.equal(sums.get('other.exe'), 'b'.repeat(64));
    });
  });

  describe('pickAsset', () => {
    const assets = [
      { name: 'atomium-1.0.1-mac-arm64-symbols.zip' },
      { name: 'atomium-1.0.1-mac-arm64.zip' },
      { name: 'atomium-1.0.1-mac-arm64.dmg' },
      { name: 'AtomiumSetup-1.0.1-x64.exe' },
      { name: 'atomium-1.0.1-linux-amd64.tar.gz' }
    ];

    it('picks the archive for the platform and architecture', () => {
      assert.equal(pickAsset(assets, 'darwin', 'arm64').name, 'atomium-1.0.1-mac-arm64.zip');
      assert.isNull(pickAsset(assets, 'darwin', 'x64'));
      assert.equal(pickAsset(assets, 'win32', 'x64').name, 'AtomiumSetup-1.0.1-x64.exe');
    });

    it('has no automatic update for Linux', () => {
      assert.isNull(pickAsset(assets, 'linux', 'x64'));
    });
  });

  describe('checking', () => {
    const payload = Buffer.from('installer bytes');
    const goodSum = crypto.createHash('sha256').update(payload).digest('hex');
    let downloadDir;

    beforeEach(() => {
      downloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atomium-updater-test-'));
    });

    afterEach(() => fs.rmSync(downloadDir, { recursive: true, force: true }));

    function release(overrides = {}) {
      return {
        tag_name: 'v1.0.1',
        html_url: 'https://example.test/release',
        body: 'notes',
        assets: [
          { name: 'AtomiumSetup-1.0.1-x64.exe', browser_download_url: 'https://example.test/setup.exe' },
          { name: 'SHA256SUMS.txt', browser_download_url: 'https://example.test/sums' }
        ],
        ...overrides
      };
    }

    function fakeFetch(rel, sums) {
      return async url => {
        if (url.includes('api.test')) {
          return rel === null
            ? { ok: false, status: 404 }
            : { ok: true, status: 200, json: async () => rel };
        }
        if (url.endsWith('/sums')) return { ok: true, status: 200, text: async () => sums };
        return { ok: true, status: 200, body: new Response(payload).body };
      };
    }

    function updater(rel, sums, extra = {}) {
      return new GitHubUpdater({
        apiUrl: 'https://api.test/latest',
        version: '1.0.0',
        platform: 'win32',
        arch: 'x64',
        downloadDir,
        fetchImpl: fakeFetch(rel, sums),
        ...extra
      });
    }

    function collect(u) {
      const events = [];
      for (const name of ['checking-for-update', 'update-available', 'update-downloaded', 'update-not-available', 'error']) {
        u.on(name, (...args) => events.push([name, ...args]));
      }
      return events;
    }

    it('downloads, verifies and offers a newer release', async () => {
      const u = updater(release(), `${goodSum}  AtomiumSetup-1.0.1-x64.exe\n`);
      const events = collect(u);
      await u.checkForUpdates();
      assert.deepEqual(events.map(e => e[0]), ['checking-for-update', 'update-available', 'update-downloaded']);
      assert.equal(events[2][3], '1.0.1');
      assert.isFalse(u.manual);
    });

    it('reports no update for the same version', async () => {
      const u = updater(release({ tag_name: 'v1.0.0' }), '');
      const events = collect(u);
      await u.checkForUpdates();
      assert.deepEqual(events.map(e => e[0]), ['checking-for-update', 'update-not-available']);
    });

    it('ignores prereleases and a missing release', async () => {
      for (const rel of [release({ prerelease: true }), release({ draft: true }), null]) {
        const u = updater(rel, '');
        const events = collect(u);
        await u.checkForUpdates();
        assert.equal(events[events.length - 1][0], 'update-not-available');
      }
    });

    it('rejects a download whose checksum does not match', async () => {
      const u = updater(release(), `${'0'.repeat(64)}  AtomiumSetup-1.0.1-x64.exe\n`);
      const events = collect(u);
      await u.checkForUpdates();
      assert.equal(events[events.length - 1][0], 'error');
      assert.match(events[events.length - 1][2], /Checksum mismatch/);
      assert.notInclude(events.map(e => e[0]), 'update-downloaded');
    });

    it('refuses to install without a checksum file', async () => {
      const rel = release({ assets: [release().assets[0]] });
      const u = updater(rel, '');
      const events = collect(u);
      await u.checkForUpdates();
      assert.equal(events[events.length - 1][0], 'error');
      assert.match(events[events.length - 1][2], /SHA256SUMS/);
    });

    it('offers a manual update where it cannot replace itself', async () => {
      const opened = [];
      const u = updater(release(), '', { platform: 'linux', openExternal: url => opened.push(url) });
      const events = collect(u);
      await u.checkForUpdates();
      assert.deepEqual(events.map(e => e[0]), ['checking-for-update', 'update-downloaded']);
      assert.isTrue(u.manual);
      u.quitAndInstall();
      assert.deepEqual(opened, ['https://example.test/release']);
    });

    it('reports a failing request as an error', async () => {
      const u = updater(release(), '', { fetchImpl: async () => ({ ok: false, status: 500 }) });
      const events = collect(u);
      await u.checkForUpdates();
      assert.equal(events[events.length - 1][0], 'error');
    });
  });
});
