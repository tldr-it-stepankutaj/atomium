'use strict';

// Builds a drag-to-Applications .dmg with the purple background from
// resources/mac/dmg-background.tiff. Uses the Python `dmgbuild` tool
// (`pip install dmgbuild`; override the executable with DMGBUILD_BIN).

const fs = require('fs-extra');
const os = require('os');
const path = require('path');
const spawnSync = require('./spawn-sync');

const CONFIG = require('../config');

module.exports = function(packagedAppPath) {
  const arch = process.arch === 'x64' ? 'x64' : process.arch;
  const outputPath = path.join(
    CONFIG.buildOutputPath,
    `atomium-${CONFIG.computedAppVersion}-mac-${arch}.dmg`
  );
  const resources = path.join(CONFIG.repositoryRootPath, 'resources');
  const settingsPath = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'atomium-dmg-')),
    'settings.py'
  );

  const settings = `
application = ${JSON.stringify(packagedAppPath)}
appname = ${JSON.stringify(path.basename(packagedAppPath))}
format = 'UDZO'
files = [application]
symlinks = {'Applications': '/Applications'}
badge_icon = ${JSON.stringify(path.join(resources, 'app-icons', CONFIG.channel, 'atomium.icns'))}
background = ${JSON.stringify(path.join(resources, 'mac', 'dmg-background.tiff'))}
window_rect = ((200, 200), (660, 400))
default_view = 'icon-view'
show_icon_preview = False
include_icon_view_settings = 'auto'
icon_size = 128
text_size = 13
icon_locations = {
    appname: (180, 205),
    'Applications': (480, 205),
}
`;
  fs.writeFileSync(settingsPath, settings);

  if (fs.existsSync(outputPath)) fs.removeSync(outputPath);
  console.log(`Creating DMG "${outputPath}"`);
  spawnSync(
    process.env.DMGBUILD_BIN || 'dmgbuild',
    ['-s', settingsPath, CONFIG.appName, outputPath],
    { stdio: 'inherit' }
  );
  fs.removeSync(path.dirname(settingsPath));
  return outputPath;
};
