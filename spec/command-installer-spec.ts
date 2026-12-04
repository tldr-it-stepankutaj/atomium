// @ts-nocheck
const path = require('path');
const fs = require('fs-plus');
const temp = require('temp').track();
const CommandInstaller = require('../src/command-installer');

describe('CommandInstaller on #darwin', () => {
  let installer, resourcesPath, installationPath, atomiumBinPath, apmBinPath;

  beforeEach(() => {
    installationPath = temp.mkdirSync('atomium-bin');

    resourcesPath = temp.mkdirSync('atomium-app');
    atomiumBinPath = path.join(resourcesPath, 'app', 'atomium.sh');
    apmBinPath = path.join(
      resourcesPath,
      'app',
      'apm',
      'node_modules',
      '.bin',
      'apm'
    );
    fs.writeFileSync(atomiumBinPath, '');
    fs.writeFileSync(apmBinPath, '');
    fs.chmodSync(atomiumBinPath, '755');
    fs.chmodSync(apmBinPath, '755');

    spyOn(CommandInstaller.prototype, 'getResourcesDirectory').andReturn(
      resourcesPath
    );
    spyOn(CommandInstaller.prototype, 'getInstallDirectory').andReturn(
      installationPath
    );
  });

  afterEach(() => {
    try {
      temp.cleanupSync();
    } catch (error) {}
  });

  it('shows an error dialog when installing commands interactively fails', () => {
    const appDelegate = jasmine.createSpyObj('appDelegate', ['confirm']);
    installer = new CommandInstaller(appDelegate);
    installer.initialize('2.0.2');
    spyOn(installer, 'installAtomiumCommand').andCallFake((__, callback) =>
      callback(new Error('an error'))
    );

    installer.installShellCommandsInteractively();

    expect(appDelegate.confirm.mostRecentCall.args[0]).toEqual({
      message: 'Failed to install shell commands',
      detail: 'an error'
    });

    appDelegate.confirm.reset();
    installer.installAtomiumCommand.andCallFake((__, callback) => callback());
    spyOn(installer, 'installApmCommand').andCallFake((__, callback) =>
      callback(new Error('another error'))
    );

    installer.installShellCommandsInteractively();

    expect(appDelegate.confirm.mostRecentCall.args[0]).toEqual({
      message: 'Failed to install shell commands',
      detail: 'another error'
    });
  });

  it('shows a success dialog when installing commands interactively succeeds', () => {
    const appDelegate = jasmine.createSpyObj('appDelegate', ['confirm']);
    installer = new CommandInstaller(appDelegate);
    installer.initialize('2.0.2');
    spyOn(installer, 'installAtomiumCommand').andCallFake((__, callback) =>
      callback(undefined, 'atomium')
    );
    spyOn(installer, 'installApmCommand').andCallFake((__, callback) =>
      callback(undefined, 'apm')
    );

    installer.installShellCommandsInteractively();

    expect(appDelegate.confirm.mostRecentCall.args[0]).toEqual({
      message: 'Commands installed.',
      detail: 'The shell commands `atomium` and `apm` are installed.'
    });
  });

  describe('when using a stable version of atomium', () => {
    beforeEach(() => {
      installer = new CommandInstaller();
      installer.initialize('2.0.2');
    });

    it("symlinks the atomium command as 'atomium'", () => {
      const installedAtomiumPath = path.join(installationPath, 'atomium');
      expect(fs.isFileSync(installedAtomiumPath)).toBeFalsy();

      waitsFor(done => {
        installer.installAtomiumCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedAtomiumPath)).toBe(
            fs.realpathSync(atomiumBinPath)
          );
          expect(fs.isExecutableSync(installedAtomiumPath)).toBe(true);
          expect(fs.isFileSync(path.join(installationPath, 'atomium-beta'))).toBe(
            false
          );
          done();
        });
      });
    });

    it("symlinks the apm command as 'apm'", () => {
      const installedApmPath = path.join(installationPath, 'apm');
      expect(fs.isFileSync(installedApmPath)).toBeFalsy();

      waitsFor(done => {
        installer.installApmCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedApmPath)).toBe(
            fs.realpathSync(apmBinPath)
          );
          expect(fs.isExecutableSync(installedApmPath)).toBeTruthy();
          expect(fs.isFileSync(path.join(installationPath, 'apm-beta'))).toBe(
            false
          );
          done();
        });
      });
    });
  });

  describe('when using a beta version of atomium', () => {
    beforeEach(() => {
      installer = new CommandInstaller();
      installer.initialize('2.2.0-beta.0');
    });

    it("symlinks the atomium command as 'atomium-beta'", () => {
      const installedAtomiumPath = path.join(installationPath, 'atomium-beta');
      expect(fs.isFileSync(installedAtomiumPath)).toBeFalsy();

      waitsFor(done => {
        installer.installAtomiumCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedAtomiumPath)).toBe(
            fs.realpathSync(atomiumBinPath)
          );
          expect(fs.isExecutableSync(installedAtomiumPath)).toBe(true);
          expect(fs.isFileSync(path.join(installationPath, 'atomium'))).toBe(
            false
          );
          done();
        });
      });
    });

    it("symlinks the apm command as 'apm-beta'", () => {
      const installedApmPath = path.join(installationPath, 'apm-beta');
      expect(fs.isFileSync(installedApmPath)).toBeFalsy();

      waitsFor(done => {
        installer.installApmCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedApmPath)).toBe(
            fs.realpathSync(apmBinPath)
          );
          expect(fs.isExecutableSync(installedApmPath)).toBeTruthy();
          expect(fs.isFileSync(path.join(installationPath, 'apm'))).toBe(false);
          done();
        });
      });
    });
  });

  describe('when using a nightly version of atomium', () => {
    beforeEach(() => {
      installer = new CommandInstaller();
      installer.initialize('2.2.0-nightly0');
    });

    it("symlinks the atomium command as 'atomium-nightly'", () => {
      const installedAtomiumPath = path.join(installationPath, 'atomium-nightly');
      expect(fs.isFileSync(installedAtomiumPath)).toBeFalsy();

      waitsFor(done => {
        installer.installAtomiumCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedAtomiumPath)).toBe(
            fs.realpathSync(atomiumBinPath)
          );
          expect(fs.isExecutableSync(installedAtomiumPath)).toBe(true);
          expect(fs.isFileSync(path.join(installationPath, 'atomium'))).toBe(
            false
          );
          done();
        });
      });
    });

    it("symlinks the apm command as 'apm-nightly'", () => {
      const installedApmPath = path.join(installationPath, 'apm-nightly');
      expect(fs.isFileSync(installedApmPath)).toBeFalsy();

      waitsFor(done => {
        installer.installApmCommand(false, error => {
          expect(error).toBeNull();
          expect(fs.realpathSync(installedApmPath)).toBe(
            fs.realpathSync(apmBinPath)
          );
          expect(fs.isExecutableSync(installedApmPath)).toBeTruthy();
          expect(fs.isFileSync(path.join(installationPath, 'nightly'))).toBe(
            false
          );
          done();
        });
      });
    });
  });
});
