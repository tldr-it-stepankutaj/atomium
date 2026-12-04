// @ts-nocheck
const temp = require('temp').track();
const fs = require('fs-plus');

describe('keymap-extensions', function() {
  beforeEach(function() {
    atomium.keymaps.configDirPath = temp.path('atomium-spec-keymap-ext');
    fs.writeFileSync(atomium.keymaps.getUserKeymapPath(), '#');
    this.userKeymapLoaded = function() {};
    atomium.keymaps.onDidLoadUserKeymap(() => this.userKeymapLoaded());
  });

  afterEach(function() {
    fs.removeSync(atomium.keymaps.configDirPath);
    atomium.keymaps.destroy();
  });

  describe('did-load-user-keymap', () =>
    it('fires when user keymap is loaded', function() {
      spyOn(this, 'userKeymapLoaded');
      atomium.keymaps.loadUserKeymap();
      expect(this.userKeymapLoaded).toHaveBeenCalled();
    }));
});
