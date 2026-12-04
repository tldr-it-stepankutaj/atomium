// @ts-nocheck
/** @babel */

import { remote } from 'electron';
import atomiumPaths from '../src/atomium-paths';
import fs from 'fs-plus';
import path from 'path';
const app = remote.app;
const temp = require('temp').track();

describe('AtomiumPaths', () => {
  const portableAtomiumHomePath = path.join(
    atomiumPaths.getAppDirectory(),
    '..',
    '.atomium'
  );

  afterEach(() => {
    atomiumPaths.setAtomiumHome(app.getPath('home'));
  });

  describe('SetAtomiumHomePath', () => {
    describe('when a portable .atomium folder exists', () => {
      beforeEach(() => {
        delete process.env.ATOMIUM_HOME;
        if (!fs.existsSync(portableAtomiumHomePath)) {
          fs.mkdirSync(portableAtomiumHomePath);
        }
      });

      afterEach(() => {
        delete process.env.ATOMIUM_HOME;
        fs.removeSync(portableAtomiumHomePath);
      });

      it('sets ATOMIUM_HOME to the portable .atomium folder if it has permission', () => {
        atomiumPaths.setAtomiumHome(app.getPath('home'));
        expect(process.env.ATOMIUM_HOME).toEqual(portableAtomiumHomePath);
      });

      it('uses ATOMIUM_HOME if no write access to portable .atomium folder', () => {
        if (process.platform === 'win32') return;

        const readOnlyPath = temp.mkdirSync('atomium-path-spec-no-write-access');
        process.env.ATOMIUM_HOME = readOnlyPath;
        fs.chmodSync(portableAtomiumHomePath, 444);
        atomiumPaths.setAtomiumHome(app.getPath('home'));
        expect(process.env.ATOMIUM_HOME).toEqual(readOnlyPath);
      });
    });

    describe('when a portable folder does not exist', () => {
      beforeEach(() => {
        delete process.env.ATOMIUM_HOME;
        fs.removeSync(portableAtomiumHomePath);
      });

      afterEach(() => {
        delete process.env.ATOMIUM_HOME;
      });

      it('leaves ATOMIUM_HOME unmodified if it was already set', () => {
        const temporaryHome = temp.mkdirSync('atomium-spec-setatomhomepath');
        process.env.ATOMIUM_HOME = temporaryHome;
        atomiumPaths.setAtomiumHome(app.getPath('home'));
        expect(process.env.ATOMIUM_HOME).toEqual(temporaryHome);
      });

      it('sets ATOMIUM_HOME to a default location if not yet set', () => {
        const expectedPath = path.join(app.getPath('home'), '.atomium');
        atomiumPaths.setAtomiumHome(app.getPath('home'));
        expect(process.env.ATOMIUM_HOME).toEqual(expectedPath);
      });
    });
  });

  describe('setUserData', () => {
    let tempAtomiumConfigPath = null;
    let tempAtomiumHomePath = null;
    let electronUserDataPath = null;
    let defaultElectronUserDataPath = null;

    beforeEach(() => {
      defaultElectronUserDataPath = app.getPath('userData');
      delete process.env.ATOMIUM_HOME;
      tempAtomiumHomePath = temp.mkdirSync('atomium-paths-specs-userdata-home');
      tempAtomiumConfigPath = path.join(tempAtomiumHomePath, '.atomium');
      fs.mkdirSync(tempAtomiumConfigPath);
      electronUserDataPath = path.join(tempAtomiumConfigPath, 'electronUserData');
      atomiumPaths.setAtomiumHome(tempAtomiumHomePath);
    });

    afterEach(() => {
      delete process.env.ATOMIUM_HOME;
      fs.removeSync(electronUserDataPath);
      try {
        temp.cleanupSync();
      } catch (e) {
        // Ignore
      }
      app.setPath('userData', defaultElectronUserDataPath);
    });

    describe('when an electronUserData folder exists', () => {
      it('sets userData path to the folder if it has permission', () => {
        fs.mkdirSync(electronUserDataPath);
        atomiumPaths.setUserData(app);
        expect(app.getPath('userData')).toEqual(electronUserDataPath);
      });

      it('leaves userData unchanged if no write access to electronUserData folder', () => {
        if (process.platform === 'win32') return;

        fs.mkdirSync(electronUserDataPath);
        fs.chmodSync(electronUserDataPath, 444);
        atomiumPaths.setUserData(app);
        fs.chmodSync(electronUserDataPath, 666);
        expect(app.getPath('userData')).toEqual(defaultElectronUserDataPath);
      });
    });

    describe('when an electronUserDataPath folder does not exist', () => {
      it('leaves userData app path unchanged', () => {
        atomiumPaths.setUserData(app);
        expect(app.getPath('userData')).toEqual(defaultElectronUserDataPath);
      });
    });
  });
});
