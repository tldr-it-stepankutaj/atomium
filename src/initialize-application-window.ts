// @ts-nocheck
const AtomiumEnvironment = require('./atomium-environment');
const ApplicationDelegate = require('./application-delegate');
const Clipboard = require('./clipboard');
const TextEditor = require('./text-editor');

require('./text-editor-component');
require('./file-system-blob-store');
require('./native-compile-cache');
require('./compile-cache');
require('./module-cache');

if (global.isGeneratingSnapshot) {
  require('atomium-about');
  require('atomium-archive-view');
  require('atomium-autocomplete-atomium-api');
  require('atomium-autocomplete-css');
  require('atomium-autocomplete-html');
  require('atomium-autocomplete-plus');
  require('atomium-autocomplete-snippets');
  require('atomium-autoflow');
  require('atomium-autosave');
  require('atomium-background-tips');
  require('atomium-bookmarks');
  require('atomium-bracket-matcher');
  require('atomium-command-palette');
  require('atomium-deprecation-cop');
  require('atomium-dev-live-reload');
  require('atomium-encoding-selector');
  require('atomium-find-and-replace');
  require('atomium-format');
  require('atomium-fuzzy-finder');
  require('atomium-git');
  require('atomium-git-diff');
  require('atomium-go-to-line');
  require('atomium-grammar-selector');
  require('atomium-image-view');
  require('atomium-incompatible-packages');
  require('atomium-keybinding-resolver');
  require('atomium-language-c');
  require('atomium-language-html');
  require('atomium-language-javascript');
  require('atomium-language-json');
  require('atomium-language-ruby');
  require('atomium-language-rust-bundled');
  require('atomium-language-typescript');
  require('atomium-lint');
  require('atomium-line-ending-selector');
  require('atomium-link');
  require('atomium-markdown-preview');
  require('atomium-notifications');
  require('atomium-open-on-github');
  require('atomium-package-generator');
  require('atomium-settings-view');
  require('atomium-snippets');
  require('atomium-spell-check');
  require('atomium-status-bar');
  require('atomium-styleguide');
  require('atomium-symbols-view');
  require('atomium-tabs');
  require('atomium-timecop');
  require('atomium-terminal');
  require('atomium-tree-view');
  require('atomium-update-package-dependencies');
  require('atomium-welcome');
  require('atomium-whitespace');
  require('atomium-wrap-guide');
}

const clipboard = new Clipboard();
TextEditor.setClipboard(clipboard);
TextEditor.viewForItem = item => atomium.views.getView(item);

global.atomium = new AtomiumEnvironment({
  clipboard,
  applicationDelegate: new ApplicationDelegate(),
  enablePersistence: true
});

// Legacy alias: external npm packages written for Atom (atom-select-list, ...) use the `atom` global.
Object.defineProperty(global, 'atom', {
  configurable: true,
  get: () => global.atomium
});

TextEditor.setScheduler(global.atomium.views);
global.atomium.preloadPackages();

// Like sands through the hourglass, so are the days of our lives.
module.exports = function({ blobStore }) {
  const { updateProcessEnv } = require('./update-process-env');
  const path = require('path');
  require('./window');
  const getWindowLoadSettings = require('./get-window-load-settings');
  const { ipcRenderer } = require('electron');
  const { resourcePath, devMode } = getWindowLoadSettings();
  require('./electron-shims');

  // Add application-specific exports to module search path.
  const exportsPath = path.join(resourcePath, 'exports');
  require('module').globalPaths.push(exportsPath);
  process.env.NODE_PATH = exportsPath;

  // Make React faster
  if (!devMode && process.env.NODE_ENV == null) {
    process.env.NODE_ENV = 'production';
  }

  global.atomium.initialize({
    window,
    document,
    blobStore,
    configDirPath: process.env.ATOMIUM_HOME,
    env: process.env
  });

  return global.atomium.startEditorWindow().then(function() {
    // Workaround for focus getting cleared upon window creation
    const windowFocused = function() {
      window.removeEventListener('focus', windowFocused);
      setTimeout(() => document.querySelector('atomium-workspace').focus(), 0);
    };
    window.addEventListener('focus', windowFocused);

    ipcRenderer.on('environment', (event, env) => updateProcessEnv(env));
  });
};
