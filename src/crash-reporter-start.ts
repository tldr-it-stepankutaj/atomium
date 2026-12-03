// @ts-nocheck
module.exports = function(params) {
  const { crashReporter } = require('electron');
  const os = require('os');
  const platformRelease = os.release();
  const arch = os.arch();
  const { releaseChannel } = params;

  // Crash uploads are disabled until the project hosts its own endpoint.
  // (The old atomium.app endpoint no longer exists.)
  // crashReporter.start only exists in the main process in modern Electron.
  if (typeof crashReporter.start !== 'function') return;
  crashReporter.start({
    productName: 'Atomium',
    companyName: 'Atomium',
    submitURL: '',
    uploadToServer: false,
    extra: { platformRelease, arch, releaseChannel }
  });
};
