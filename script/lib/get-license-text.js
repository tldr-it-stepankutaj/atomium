'use strict';

const fs = require('fs');
const path = require('path');

const licenseOverrides = require('../license-overrides');
const CONFIG = require('../config');

const LICENSE_FILE = /^(licen[sc]e|copying|unlicense)([-._].*)?$/i;

// Normalises the license names the way the old legal-eagle module did.
function mungeLicenseName(license) {
  if (!license) return undefined;
  if (/[\s(]*BSD-.*/.test(license)) return 'BSD';
  if (/[\s(]*Apache.*/.test(license)) return 'Apache';
  if (/[\s(]*ISC.*/.test(license)) return 'ISC';
  if (/[\s(]*MIT.*/.test(license)) return 'MIT';
  if (license === 'WTFPL') return 'WTF';
  if (/[\s(]*unlicen[sc]e/i.test(license)) return 'Unlicense';
  if (/[\s(]*CC-BY(-\d(\.\d)*)?/i.test(license)) return 'CC-BY';
  if (/[\s(]*Public Domain/i.test(license)) return 'Public Domain';
  if (/[\s(]*LGPL(-.+)*/.test(license)) return 'LGPL';
  if (/[\s(]*[^L]GPL(-.+)*/.test(license)) return 'GPL';
  return license;
}

function licenseNameOf(metadata) {
  let license = metadata.license;
  if (license == null && Array.isArray(metadata.licenses)) {
    license = metadata.licenses[0];
  }
  if (license && license.type != null) license = license.type;
  if (Array.isArray(license)) license = license[0];
  return typeof license === 'string' ? license : undefined;
}

function repositoryOf(metadata) {
  const repository = metadata.repository;
  if (repository && typeof repository === 'object' && repository.url) {
    return repository.url
      .replace('git://github.com', 'https://github.com')
      .replace('.git', '');
  }
  return repository;
}

function readLicenseFile(directory) {
  let names;
  try {
    names = fs.readdirSync(directory).filter(name => LICENSE_FILE.test(name));
  } catch (error) {
    return undefined;
  }
  for (const name of names.sort()) {
    const file = path.join(directory, name);
    if (fs.statSync(file).isFile()) {
      return { source: name, sourceText: fs.readFileSync(file, 'utf8') };
    }
  }
  return undefined;
}

function describePackage(metadata, directory) {
  const entry = { repository: repositoryOf(metadata) };
  const fromFile = readLicenseFile(directory);
  const name = mungeLicenseName(licenseNameOf(metadata));
  if (name != null) {
    entry.license = name;
    entry.source = fromFile ? fromFile.source : 'package.json';
    if (fromFile) entry.sourceText = fromFile.sourceText;
  } else if (fromFile) {
    entry.license = 'UNKNOWN';
    entry.source = fromFile.source;
    entry.sourceText = fromFile.sourceText;
  } else {
    entry.license = 'UNKNOWN';
  }
  return entry;
}

// Walks the production dependency tree below `directory` (like npm would
// resolve it) and collects one entry per name@version.
function collect(summary, directory) {
  let metadata;
  try {
    metadata = JSON.parse(
      fs.readFileSync(path.join(directory, 'package.json'), 'utf8')
    );
  } catch (error) {
    return;
  }
  const id = `${metadata.name}@${metadata.version}`;
  if (summary[id] != null) return;
  summary[id] = describePackage(metadata, directory);

  const dependencies = Object.assign(
    {},
    metadata.dependencies,
    metadata.optionalDependencies
  );
  for (const dependency of Object.keys(dependencies)) {
    // Resolve like node: nearest node_modules walking up from this package.
    for (
      let current = directory;
      ;
      current = path.dirname(path.dirname(current))
    ) {
      const candidate = path.join(current, 'node_modules', dependency);
      if (fs.existsSync(path.join(candidate, 'package.json'))) {
        collect(summary, candidate);
        break;
      }
      if (path.dirname(current) === current || current === CONFIG.repositoryRootPath) break;
    }
  }
}

module.exports = function() {
  const packagesLicenses = Object.assign({}, licenseOverrides);
  collect(packagesLicenses, CONFIG.repositoryRootPath);

  let text =
    fs.readFileSync(path.join(CONFIG.repositoryRootPath, 'LICENSE.md'), 'utf8') +
    '\n\n' +
    'This application bundles the following third-party packages in accordance\n' +
    'with the following licenses:\n\n';
  for (const packageName of Object.keys(packagesLicenses).sort()) {
    const packageLicense = packagesLicenses[packageName];
    text +=
      '-------------------------------------------------------------------------\n\n';
    text += `Package: ${packageName}\n`;
    text += `License: ${packageLicense.license}\n`;
    if (packageLicense.source) {
      text += `License Source: ${packageLicense.source}\n`;
    }
    if (packageLicense.sourceText) {
      text += `Source Text:\n\n${packageLicense.sourceText}`;
    }
    text += '\n';
  }
  return Promise.resolve(text);
};
