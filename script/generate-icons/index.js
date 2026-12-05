#!/usr/bin/env node
'use strict';

// Regenerates every Atomium icon from the SVG templates in ./templates.js:
//   resources/app-icons/<channel>/{png/*.png,atomium.icns,atomium.ico}
//   resources/win/visualElements/*.png, resources/win/{file,folder}.ico, resources/mac/file.icns
// Rendering uses Electron (any Electron binary: set ELECTRON_BIN), .icns needs macOS `iconutil`.
//
//   ELECTRON_BIN=/path/to/Electron node script/generate-icons

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('./templates');

const root = path.resolve(__dirname, '..', '..');
const res = path.join(root, 'resources');
const electron = process.env.ELECTRON_BIN;
if (!electron) {
  console.error('Set ELECTRON_BIN to an Electron executable (used only to rasterize SVG).');
  process.exit(1);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'atomium-icons-'));
const srcDir = path.join(res, 'app-icons', 'src');
fs.mkdirSync(srcDir, { recursive: true });

const jobs = [];
const svgFile = (name, content) => {
  const file = path.join(srcDir, name + '.svg');
  fs.writeFileSync(file, content);
  return file;
};
const job = (svg, size, out) => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  jobs.push({ svg, size, out });
};

const SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
const iconset = {}; // channel -> {size: file}

for (const channel of Object.keys(T.CHANNELS)) {
  const svg = svgFile(`atomium-${channel}`, T.appIcon(channel));
  iconset[channel] = {};
  for (const size of SIZES) {
    const out = path.join(res, 'app-icons', channel, 'png', `${size}.png`);
    job(svg, size, out);
    iconset[channel][size] = out;
  }
}

const tileSvg = svgFile('atomium-tile', T.tile());
for (const [base, name] of [[150, 'Square150x150Logo'], [71, 'Square71x71Logo'], [44, 'Square44x44Logo']]) {
  for (const scale of [100, 125, 150, 200, 400]) {
    job(tileSvg, Math.round((base * scale) / 100), path.join(res, 'win', 'visualElements', `${name}.scale-${scale}.png`));
  }
}

const fileSvg = svgFile('atomium-file', T.fileIcon());
const folderSvg = svgFile('atomium-folder', T.folderIcon());
const docSizes = [16, 20, 24, 32, 40, 48, 64, 128, 256, 512, 1024];
const fileSet = {}, folderSet = {};
for (const size of docSizes) {
  fileSet[size] = path.join(work, `file-${size}.png`);
  folderSet[size] = path.join(work, `folder-${size}.png`);
  job(fileSvg, size, fileSet[size]);
  job(folderSvg, size, folderSet[size]);
}

const jobsFile = path.join(work, 'jobs.json');
fs.writeFileSync(jobsFile, JSON.stringify(jobs));
console.log(`Rendering ${jobs.length} images with Electron...`);
execFileSync(electron, [path.join(__dirname, 'render.js'), jobsFile], { stdio: 'inherit' });

// ICO with embedded PNGs (Vista+).
function writeIco(out, files) {
  const entries = Object.keys(files).map(Number).filter(s => s <= 256).sort((a, b) => a - b);
  const images = entries.map(s => fs.readFileSync(files[s]));
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach((s, i) => {
    const p = 6 + i * 16;
    header.writeUInt8(s === 256 ? 0 : s, p); header.writeUInt8(s === 256 ? 0 : s, p + 1);
    header.writeUInt8(0, p + 2); header.writeUInt8(0, p + 3);
    header.writeUInt16LE(1, p + 4); header.writeUInt16LE(32, p + 6);
    header.writeUInt32LE(images[i].length, p + 8); header.writeUInt32LE(offset, p + 12);
    offset += images[i].length;
  });
  fs.writeFileSync(out, Buffer.concat([header, ...images]));
}

// ICNS through macOS iconutil.
function writeIcns(out, files) {
  const dir = path.join(work, path.basename(out) + '.iconset');
  fs.mkdirSync(dir, { recursive: true });
  for (const base of [16, 32, 128, 256, 512]) {
    fs.copyFileSync(files[base], path.join(dir, `icon_${base}x${base}.png`));
    fs.copyFileSync(files[base * 2], path.join(dir, `icon_${base}x${base}@2x.png`));
  }
  execFileSync('iconutil', ['-c', 'icns', dir, '-o', out]);
}

for (const channel of Object.keys(T.CHANNELS)) {
  writeIco(path.join(res, 'app-icons', channel, 'atomium.ico'), iconset[channel]);
  if (process.platform === 'darwin') writeIcns(path.join(res, 'app-icons', channel, 'atomium.icns'), iconset[channel]);
}
writeIco(path.join(res, 'win', 'file.ico'), fileSet);
writeIco(path.join(res, 'win', 'folder.ico'), folderSet);
if (process.platform === 'darwin') writeIcns(path.join(res, 'mac', 'file.icns'), fileSet);

fs.rmSync(work, { recursive: true, force: true });
console.log('Icons generated.');
