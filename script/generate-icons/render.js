// Electron main script: renders SVG files to transparent PNGs.
// Usage: electron render.js <jobs.json>   (jobs: [{svg, size, out}] or, for a
// non-square image, [{svg, width, height, out}])
const { app, BrowserWindow } = require('electron');
const fs = require('fs');

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();
// Keep running after each window is destroyed (default would quit the app).
app.on('window-all-closed', () => {});

const jobs = JSON.parse(fs.readFileSync(process.argv[process.argv.length - 1], 'utf8'));

function render({ svg, size, width, height, out }) {
  if (width && height) return renderRect({ svg, width, height, out });
  // Tiny windows are clamped by the OS: render at >= 256 and scale down.
  const renderSize = Math.max(size, 256);
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      width: renderSize,
      height: renderSize,
      useContentSize: true,
      transparent: true,
      frame: false,
      webPreferences: { offscreen: true }
    });
    win.webContents.setFrameRate(10);
    const svgText = fs.readFileSync(svg, 'utf8').replace(
      /<svg ([^>]*?)width="\d+" height="\d+"/,
      `<svg $1width="${renderSize}" height="${renderSize}"`
    );
    const html = `<!doctype html><body style="margin:0;background:transparent;overflow:hidden">${svgText}</body>`;
    let ready = false;
    let done = false;
    win.webContents.on('paint', (_event, _dirty, image) => {
      if (!ready || done) return;
      const s = image.getSize();
      if (s.width !== renderSize || s.height !== renderSize) return;
      done = true;
      const final = size === renderSize ? image : image.resize({ width: size, height: size, quality: 'best' });
      fs.writeFileSync(out, final.toPNG());
      win.destroy();
      resolve();
    });
    win.webContents.on('did-fail-load', (_e, _code, desc) => reject(new Error(desc)));
    win.webContents.on('did-finish-load', () => {
      setTimeout(() => {
        ready = true;
        win.webContents.invalidate();
      }, 400);
    });
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    setTimeout(() => !done && reject(new Error('timeout rendering ' + out)), 20000);
  });
}

// Renders an SVG at exactly width x height (no scaling), transparent background.
function renderRect({ svg, width, height, out }) {
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      width,
      height,
      useContentSize: true,
      transparent: true,
      frame: false,
      webPreferences: { offscreen: true }
    });
    win.webContents.setFrameRate(10);
    const html = `<!doctype html><body style="margin:0;background:transparent;overflow:hidden">${fs.readFileSync(svg, 'utf8')}</body>`;
    let ready = false;
    let done = false;
    win.webContents.on('paint', (_event, _dirty, image) => {
      if (!ready || done) return;
      const s = image.getSize();
      if (s.width !== width || s.height !== height) return;
      done = true;
      fs.writeFileSync(out, image.toPNG());
      win.destroy();
      resolve();
    });
    win.webContents.on('did-fail-load', (_e, _code, desc) => reject(new Error(desc)));
    win.webContents.on('did-finish-load', () => {
      setTimeout(() => {
        ready = true;
        win.webContents.invalidate();
      }, 400);
    });
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    setTimeout(() => !done && reject(new Error('timeout rendering ' + out)), 20000);
  });
}

app.whenReady().then(async () => {
  try {
    for (const job of jobs) await render(job);
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
