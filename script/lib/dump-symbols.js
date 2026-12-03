'use strict';

// Crash-symbol dumping (via the unmaintained `minidump` module, whose install
// step requires yarn) was removed together with the old atomium.app crash-report
// pipeline. Re-add it when the project hosts its own crash reporting.

module.exports = function() {
  console.log('Skipping symbol dumping (crash reporting is disabled)'.gray);
  return Promise.resolve();
};
