'use strict';

// Electron >= 21 refuses to load native addons that are not context-aware
// ("Loading non context-aware native addons has been disabled"). Most addons
// Atomium depends on are unmaintained NAN modules registered with the legacy
// `NODE_MODULE(name, init)` macro. This rewrites that registration to
// `NODE_MODULE_INIT()`, which creates a context-aware addon, in every addon
// source tree below `rootPath/node_modules`. Returns the package directories
// that were changed so the caller can rebuild exactly those.

const fs = require('fs');
const path = require('path');

const REGISTRATION = /NODE_MODULE\(\s*(\w+)\s*,\s*([\w:]+)\s*\)\s*;?/;

function findAddonDirs(dir, found, depth) {
  if (depth > 8) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  if (entries.some(e => e.name === 'binding.gyp')) found.push(dir);
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const isContainer =
      entry.name === 'node_modules' ||
      entry.name.startsWith('@') ||
      path.basename(dir) === 'node_modules' ||
      path.basename(dir).startsWith('@');
    if (['build', 'deps', 'vendor', 'test', '.bin', 'src'].includes(entry.name)) continue;
    if (isContainer) findAddonDirs(path.join(dir, entry.name), found, depth + 1);
  }
}

function sourceFiles(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['build', 'node_modules', 'deps', 'vendor'].includes(entry.name)) sourceFiles(full, out);
    } else if (/\.(cc|cpp|mm)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function patchFile(file) {
  const source = fs.readFileSync(file, 'utf8');
  const match = REGISTRATION.exec(source);
  // Skip addons that already register context-aware (NAN_MODULE_WORKER_ENABLED).
  if (!match || /NAN_MODULE_WORKER_ENABLED|NODE_MODULE_CONTEXT_AWARE/.test(source)) return false;
  const modname = match[1];
  const init = match[2];
  // Init functions come in `(exports)` and `(exports, module)` flavours.
  const bare = init.split('::').pop();
  const takesModule = new RegExp(`\\b${bare}\\s*\\([^)]*\\bmodule\\b`).test(source);
  const call = takesModule ? `${init}(exports, module.As<v8::Object>());` : `${init}(exports);`;
  const replacement =
    `static void ${modname}_context_aware_init(v8::Local<v8::Object> exports, v8::Local<v8::Value> module, v8::Local<v8::Context> context) { ${call} }\n` +
    `NODE_MODULE_CONTEXT_AWARE(${modname}, ${modname}_context_aware_init)`;
  fs.writeFileSync(file, source.replace(REGISTRATION, replacement));
  return true;
}

module.exports = function patchNativeAddons(rootPath) {
  const dirs = [];
  findAddonDirs(path.join(rootPath, 'node_modules'), dirs, 0);
  const patched = [];
  for (const dir of dirs) {
    let changed = false;
    for (const file of sourceFiles(dir, [])) {
      if (patchFile(file)) changed = true;
    }
    if (changed) patched.push(dir);
  }
  return patched;
};
