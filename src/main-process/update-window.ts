// @ts-nocheck
// The small window that installs an update: it drives `GitHubUpdater#downloadUpdate`, shows the progress
// (downloading, unpacking, installing) and then offers "Relaunch". Page: static/update-window.html.
const { BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const getAppName = require('../get-app-name');

const PAGE = path.resolve(__dirname, '..', '..', 'static', 'update-window.html');
const PRELOAD = path.resolve(__dirname, '..', '..', 'static', 'update-preload.js');
const ICON_PATH = path.resolve(__dirname, '..', '..', 'resources', 'atomium.png');

module.exports = class UpdateWindow {
  // updater: GitHubUpdater; relaunch: async () => boolean (false when the user cancelled)
  constructor({ updater, relaunch, onClosed }) {
    this.updater = updater;
    this.relaunch = relaunch;
    this.onClosed = onClosed;
    this.version = updater.available ? updater.available.version : updater.pending && updater.pending.version;
    this.state = { phase: 'downloading', version: this.version, received: 0, total: 0 };
    this.onProgress = state => this.setState(state);
    this.onAction = (event, action) => {
      if (this.window && event.sender === this.window.webContents) this.handleAction(action);
    };
  }

  open() {
    this.window = new BrowserWindow({
      width: 460,
      height: 250,
      show: false,
      title: `${getAppName()} Update`,
      icon: ICON_PATH,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      backgroundColor: '#1d2026',
      webPreferences: {
        preload: PRELOAD,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    this.window.setMenuBarVisibility(false);
    this.window.once('ready-to-show', () => this.window.show());
    this.window.webContents.on('did-finish-load', () => this.send());
    this.window.on('closed', () => {
      this.updater.removeListener('progress', this.onProgress);
      ipcMain.removeListener('update-window:action', this.onAction);
      this.window = null;
      this.onClosed();
    });
    ipcMain.on('update-window:action', this.onAction);
    this.updater.on('progress', this.onProgress);
    this.window.loadFile(PAGE);
    this.start();
  }

  focus() {
    if (!this.window) return;
    if (this.window.isMinimized()) this.window.restore();
    this.window.focus();
  }

  async start() {
    this.setState({ phase: 'downloading', version: this.version, received: 0, total: 0 });
    try {
      const pending = await this.updater.downloadUpdate();
      this.setState({ phase: 'ready', version: (pending && pending.version) || this.version });
    } catch (error) {
      this.setState({ phase: 'error', version: this.version, message: error.message });
    }
  }

  async handleAction(action) {
    switch (action) {
      case 'relaunch': {
        this.setState({ phase: 'relaunching', version: this.version });
        let relaunched = false;
        try {
          relaunched = await this.relaunch();
        } catch (error) {
          this.setState({ phase: 'error', version: this.version, message: error.message });
          return;
        }
        // false: cancelled (unsaved changes), the user can try again
        if (!relaunched) this.setState({ phase: 'ready', version: this.version });
        break;
      }
      case 'retry':
        this.start();
        break;
      case 'release-page':
        if (this.updater.releaseUrl) shell.openExternal(this.updater.releaseUrl);
        break;
      case 'close':
        if (this.window) this.window.close();
        break;
    }
  }

  setState(state) {
    this.state = state;
    this.send();
  }

  send() {
    if (this.window && !this.window.isDestroyed() && !this.window.webContents.isLoading()) {
      this.window.webContents.send('update-window:state', this.state);
    }
  }
};
