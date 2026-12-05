// @ts-nocheck
const fs = require('fs-plus');
const path = require('path');
const season = require('season');
const temp = require('temp').track();
const runAtomium = require('./helpers/start-atomium');

describe('Smoke Test', () => {
  // Fails on win32
  if (process.platform !== 'darwin') {
    return;
  }

  const atomiumHome = temp.mkdirSync('atomium-home');

  beforeEach(() => {
    jasmine.useRealClock();
    season.writeFileSync(path.join(atomiumHome, 'config.cson'), {
      '*': {
        welcome: { showOnStartup: false },
        core: {
          telemetryConsent: 'no',
          disabledPackages: ['atomium-github']
        }
      }
    });
  });

  it('can open a file in Atomium and perform basic operations on it', async () => {
    const tempDirPath = temp.mkdirSync('empty-dir');
    const filePath = path.join(tempDirPath, 'new-file');

    fs.writeFileSync(filePath, '', { encoding: 'utf8' });

    runAtomium([tempDirPath], { ATOMIUM_HOME: atomiumHome }, async client => {
      const roots = await client.treeViewRootDirectories();
      expect(roots).toEqual([tempDirPath]);

      await client.execute(filePath => atomium.workspace.open(filePath), filePath);

      const textEditorElement = await client.$('atomium-text-editor');
      await textEditorElement.waitForExist(5000);

      await client.waitForPaneItemCount(1, 1000);

      await textEditorElement.click();

      const closestElement = await client.execute(() =>
        document.activeElement.closest('atomium-text-editor')
      );
      expect(closestElement).not.toBeNull();

      await client.keys('Hello!');

      const text = await client.execute(() =>
        atomium.workspace.getActiveTextEditor().getText()
      );
      expect(text).toBe('Hello!');

      await client.dispatchCommand('editor:delete-line');
    });
  });
});
