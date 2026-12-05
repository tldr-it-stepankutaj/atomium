#!/usr/bin/env node
'use strict';

// Regenerates resources/mac/dmg-background.tiff, the (retina) background of the
// macOS .dmg window. Rasterizing uses Electron (any Electron binary: set
// ELECTRON_BIN), combining the 1x and 2x images needs macOS `tiffutil`.
//
//   ELECTRON_BIN=/path/to/Electron node script/generate-dmg-background.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('./generate-icons/templates');

const electron = process.env.ELECTRON_BIN;
if (!electron) {
  console.error('Set ELECTRON_BIN to an Electron executable (used only to rasterize SVG).');
  process.exit(1);
}

const root = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'atomium-dmg-'));
const sizes = [[1, 660, 400], [2, 1320, 800]];
const jobs = sizes.map(([scale, width, height]) => {
  const svg = path.join(work, `bg@${scale}x.svg`);
  fs.writeFileSync(svg, T.dmgBackground(width, height));
  return { svg, width, height, out: path.join(work, `bg@${scale}x.png`) };
});
const jobsFile = path.join(work, 'jobs.json');
fs.writeFileSync(jobsFile, JSON.stringify(jobs));

execFileSync(electron, [path.join(__dirname, 'generate-icons', 'render.js'), jobsFile], { stdio: 'inherit' });

const out = path.join(root, 'resources', 'mac', 'dmg-background.tiff');
execFileSync('tiffutil', ['-cathidpicheck', jobs[0].out, jobs[1].out, '-out', out], { stdio: 'inherit' });
console.log(`Wrote ${out}`);
