'use strict';

const electronInstaller = require('electron-winstaller');
const fs = require('fs');
const glob = require('./glob-compat');
const path = require('path');

const CONFIG = require('../config');

module.exports = packagedAppPath => {
  const options = {
    name: CONFIG.channelName,
    title: CONFIG.appName,
    exe: CONFIG.executableName,
    appDirectory: packagedAppPath,
    authors: CONFIG.appMetadata.author.name,
    iconUrl: `https://raw.githubusercontent.com/tldr-it-stepankutaj/atomium/main/resources/app-icons/${
      CONFIG.channel
    }/atomium.ico`,
    loadingGif: path.join(
      CONFIG.repositoryRootPath,
      'resources',
      'win',
      'loading.gif'
    ),
    outputDirectory: CONFIG.buildOutputPath,
    noMsi: true,
    setupExe: `AtomiumSetup-${CONFIG.computedAppVersion}-${process.arch}.exe`,
    setupIcon: path.join(
      CONFIG.repositoryRootPath,
      'resources',
      'app-icons',
      CONFIG.channel,
      'atomium.ico'
    )
  };

  const cleanUp = () => {
    const releasesPath = `${CONFIG.buildOutputPath}/RELEASES`;
    if (process.arch === 'x64' && fs.existsSync(releasesPath)) {
      fs.renameSync(releasesPath, `${releasesPath}-x64`);
    }

    let appName =
      CONFIG.channel === 'stable' ? 'atomium' : `atomium-${CONFIG.channel}`;
    for (let nupkgPath of glob.sync(
      `${CONFIG.buildOutputPath}/${appName}-*.nupkg`
    )) {
      if (!nupkgPath.includes(CONFIG.computedAppVersion)) {
        console.log(
          `Deleting downloaded nupkg for previous version at ${nupkgPath} to prevent it from being stored as an artifact`
        );
        fs.unlinkSync(nupkgPath);
      } else {
        if (process.arch === 'x64') {
          // Use the original .nupkg filename to generate the `atomium-x64` name by inserting `-x64` after `atomium`
          const newNupkgPath = nupkgPath.replace(
            `${appName}-`,
            `${appName}-x64-`
          );
          fs.renameSync(nupkgPath, newNupkgPath);
        }
      }
    }

    return `${CONFIG.buildOutputPath}/${options.setupExe}`;
  };

  console.log(`Creating Windows Installer for ${packagedAppPath}`);
  return electronInstaller
    .createWindowsInstaller(options)
    .then(cleanUp, error => {
      cleanUp();
      return Promise.reject(error);
    });
};
