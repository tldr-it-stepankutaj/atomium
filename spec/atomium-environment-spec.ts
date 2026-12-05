// @ts-nocheck
const { conditionPromise } = require('./async-spec-helpers');
const fs = require('fs');
const path = require('path');
const temp = require('temp').track();
const AtomiumEnvironment = require('../src/atomium-environment');

describe('AtomiumEnvironment', () => {
  afterEach(() => {
    try {
      temp.cleanupSync();
    } catch (error) {}
  });

  describe('window sizing methods', () => {
    describe('::getPosition and ::setPosition', () => {
      let originalPosition = null;
      beforeEach(() => (originalPosition = atomium.getPosition()));

      afterEach(() => atomium.setPosition(originalPosition.x, originalPosition.y));

      it('sets the position of the window, and can retrieve the position just set', () => {
        atomium.setPosition(22, 45);
        expect(atomium.getPosition()).toEqual({ x: 22, y: 45 });
      });
    });

    describe('::getSize and ::setSize', () => {
      let originalSize = null;
      beforeEach(() => (originalSize = atomium.getSize()));
      afterEach(() => atomium.setSize(originalSize.width, originalSize.height));

      it('sets the size of the window, and can retrieve the size just set', async () => {
        const newWidth = originalSize.width - 12;
        const newHeight = originalSize.height - 23;
        await atomium.setSize(newWidth, newHeight);
        expect(atomium.getSize()).toEqual({ width: newWidth, height: newHeight });
      });
    });
  });

  describe('.isReleasedVersion()', () => {
    it('returns false if the version is a SHA and true otherwise', () => {
      let version = '0.1.0';
      spyOn(atomium, 'getVersion').andCallFake(() => version);
      expect(atomium.isReleasedVersion()).toBe(true);
      version = '36b5518';
      expect(atomium.isReleasedVersion()).toBe(false);
    });
  });

  describe('loading default config', () => {
    it('loads the default core config schema', () => {
      expect(atomium.config.get('core.excludeVcsIgnoredPaths')).toBe(true);
      expect(atomium.config.get('core.followSymlinks')).toBe(true);
      expect(atomium.config.get('editor.showInvisibles')).toBe(false);
    });
  });

  describe('window onerror handler', () => {
    let devToolsPromise = null;
    beforeEach(() => {
      devToolsPromise = Promise.resolve();
      spyOn(atomium, 'openDevTools').andReturn(devToolsPromise);
      spyOn(atomium, 'executeJavaScriptInDevTools');
    });

    it('will open the dev tools when an error is triggered', async () => {
      try {
        a + 1; // eslint-disable-line no-undef, no-unused-expressions
      } catch (e) {
        window.onerror(e.toString(), 'abc', 2, 3, e);
      }

      await devToolsPromise;
      expect(atomium.openDevTools).toHaveBeenCalled();
      expect(atomium.executeJavaScriptInDevTools).toHaveBeenCalled();
    });

    describe('::onWillThrowError', () => {
      let willThrowSpy = null;

      beforeEach(() => {
        willThrowSpy = jasmine.createSpy();
      });

      it('is called when there is an error', () => {
        let error = null;
        atomium.onWillThrowError(willThrowSpy);
        try {
          a + 1; // eslint-disable-line no-undef, no-unused-expressions
        } catch (e) {
          error = e;
          window.onerror(e.toString(), 'abc', 2, 3, e);
        }

        delete willThrowSpy.mostRecentCall.args[0].preventDefault;
        expect(willThrowSpy).toHaveBeenCalledWith({
          message: error.toString(),
          url: 'abc',
          line: 2,
          column: 3,
          originalError: error
        });
      });

      it('will not show the devtools when preventDefault() is called', () => {
        willThrowSpy.andCallFake(errorObject => errorObject.preventDefault());
        atomium.onWillThrowError(willThrowSpy);

        try {
          a + 1; // eslint-disable-line no-undef, no-unused-expressions
        } catch (e) {
          window.onerror(e.toString(), 'abc', 2, 3, e);
        }

        expect(willThrowSpy).toHaveBeenCalled();
        expect(atomium.openDevTools).not.toHaveBeenCalled();
        expect(atomium.executeJavaScriptInDevTools).not.toHaveBeenCalled();
      });
    });

    describe('::onDidThrowError', () => {
      let didThrowSpy = null;
      beforeEach(() => (didThrowSpy = jasmine.createSpy()));

      it('is called when there is an error', () => {
        let error = null;
        atomium.onDidThrowError(didThrowSpy);
        try {
          a + 1; // eslint-disable-line no-undef, no-unused-expressions
        } catch (e) {
          error = e;
          window.onerror(e.toString(), 'abc', 2, 3, e);
        }
        expect(didThrowSpy).toHaveBeenCalledWith({
          message: error.toString(),
          url: 'abc',
          line: 2,
          column: 3,
          originalError: error
        });
      });
    });
  });

  describe('.assert(condition, message, callback)', () => {
    let errors = null;

    beforeEach(() => {
      errors = [];
      spyOn(atomium, 'isReleasedVersion').andReturn(true);
      atomium.onDidFailAssertion(error => errors.push(error));
    });

    describe('if the condition is false', () => {
      it('notifies onDidFailAssertion handlers with an error object based on the call site of the assertion', () => {
        const result = atomium.assert(false, 'a == b');
        expect(result).toBe(false);
        expect(errors.length).toBe(1);
        expect(errors[0].message).toBe('Assertion failed: a == b');
        expect(errors[0].stack).toContain('atomium-environment-spec');
      });

      describe('if passed a callback function', () => {
        it("calls the callback with the assertion failure's error object", () => {
          let error = null;
          atomium.assert(false, 'a == b', e => (error = e));
          expect(error).toBe(errors[0]);
        });
      });

      describe('if passed metadata', () => {
        it("assigns the metadata on the assertion failure's error object", () => {
          atomium.assert(false, 'a == b', { foo: 'bar' });
          expect(errors[0].metadata).toEqual({ foo: 'bar' });
        });
      });

      describe('when Atomium has been built from source', () => {
        it('throws an error', () => {
          atomium.isReleasedVersion.andReturn(false);
          expect(() => atomium.assert(false, 'testing')).toThrow(
            'Assertion failed: testing'
          );
        });
      });
    });

    describe('if the condition is true', () => {
      it('does nothing', () => {
        const result = atomium.assert(true, 'a == b');
        expect(result).toBe(true);
        expect(errors).toEqual([]);
      });
    });
  });

  describe('saving and loading', () => {
    beforeEach(() => (atomium.enablePersistence = true));

    afterEach(() => (atomium.enablePersistence = false));

    it('selects the state based on the current project paths', async () => {
      jasmine.useRealClock();

      const [dir1, dir2] = [temp.mkdirSync('dir1-'), temp.mkdirSync('dir2-')];

      const loadSettings = Object.assign(atomium.getLoadSettings(), {
        initialProjectRoots: [dir1],
        windowState: null
      });

      spyOn(atomium, 'getLoadSettings').andCallFake(() => loadSettings);
      spyOn(atomium, 'serialize').andReturn({ stuff: 'cool' });

      atomium.project.setPaths([dir1, dir2]);

      // State persistence will fail if other Atomium instances are running
      expect(await atomium.stateStore.connect()).toBe(true);

      await atomium.saveState();
      expect(await atomium.loadState()).toBeFalsy();

      loadSettings.initialProjectRoots = [dir2, dir1];
      expect(await atomium.loadState()).toEqual({ stuff: 'cool' });
    });

    it('saves state when the CPU is idle after a keydown or mousedown event', () => {
      const atomiumEnv = new AtomiumEnvironment({
        applicationDelegate: global.atomium.applicationDelegate
      });
      const idleCallbacks = [];
      atomiumEnv.initialize({
        window: {
          requestIdleCallback(callback) {
            idleCallbacks.push(callback);
          },
          addEventListener() {},
          removeEventListener() {}
        },
        document: document.implementation.createHTMLDocument()
      });

      spyOn(atomiumEnv, 'saveState');

      const keydown = new KeyboardEvent('keydown');
      atomiumEnv.document.dispatchEvent(keydown);
      advanceClock(atomiumEnv.saveStateDebounceInterval);
      idleCallbacks.shift()();
      expect(atomiumEnv.saveState).toHaveBeenCalledWith({ isUnloading: false });
      expect(atomiumEnv.saveState).not.toHaveBeenCalledWith({ isUnloading: true });

      atomiumEnv.saveState.reset();
      const mousedown = new MouseEvent('mousedown');
      atomiumEnv.document.dispatchEvent(mousedown);
      advanceClock(atomiumEnv.saveStateDebounceInterval);
      idleCallbacks.shift()();
      expect(atomiumEnv.saveState).toHaveBeenCalledWith({ isUnloading: false });
      expect(atomiumEnv.saveState).not.toHaveBeenCalledWith({ isUnloading: true });

      atomiumEnv.destroy();
    });

    it('ignores mousedown/keydown events happening after calling prepareToUnloadEditorWindow', async () => {
      const atomiumEnv = new AtomiumEnvironment({
        applicationDelegate: global.atomium.applicationDelegate
      });
      const idleCallbacks = [];
      atomiumEnv.initialize({
        window: {
          requestIdleCallback(callback) {
            idleCallbacks.push(callback);
          },
          addEventListener() {},
          removeEventListener() {}
        },
        document: document.implementation.createHTMLDocument()
      });

      spyOn(atomiumEnv, 'saveState');

      let mousedown = new MouseEvent('mousedown');
      atomiumEnv.document.dispatchEvent(mousedown);
      expect(atomiumEnv.saveState).not.toHaveBeenCalled();
      await atomiumEnv.prepareToUnloadEditorWindow();
      expect(atomiumEnv.saveState).toHaveBeenCalledWith({ isUnloading: true });

      advanceClock(atomiumEnv.saveStateDebounceInterval);
      idleCallbacks.shift()();
      expect(atomiumEnv.saveState.calls.length).toBe(1);

      mousedown = new MouseEvent('mousedown');
      atomiumEnv.document.dispatchEvent(mousedown);
      advanceClock(atomiumEnv.saveStateDebounceInterval);
      idleCallbacks.shift()();
      expect(atomiumEnv.saveState.calls.length).toBe(1);

      atomiumEnv.destroy();
    });

    it('serializes the project state with all the options supplied in saveState', async () => {
      spyOn(atomium.project, 'serialize').andReturn({ foo: 42 });

      await atomium.saveState({ anyOption: 'any option' });
      expect(atomium.project.serialize.calls.length).toBe(1);
      expect(atomium.project.serialize.mostRecentCall.args[0]).toEqual({
        anyOption: 'any option'
      });
    });

    it('serializes the text editor registry', async () => {
      await atomium.packages.activatePackage('atomium-language-text');
      const editor = await atomium.workspace.open('sample.js');
      expect(atomium.grammars.assignLanguageMode(editor, 'text.plain')).toBe(true);

      const atomium2 = new AtomiumEnvironment({
        applicationDelegate: atomium.applicationDelegate,
        window: document.createElement('div'),
        document: Object.assign(document.createElement('div'), {
          body: document.createElement('div'),
          head: document.createElement('div')
        })
      });
      atomium2.initialize({ document, window });

      await atomium2.deserialize(atomium.serialize());
      await atomium2.packages.activatePackage('atomium-language-text');
      const editor2 = atomium2.workspace.getActiveTextEditor();
      expect(
        editor2
          .getBuffer()
          .getLanguageMode()
          .getLanguageId()
      ).toBe('text.plain');
      atomium2.destroy();
    });

    describe('deserialization failures', () => {
      it('propagates unrecognized project state restoration failures', async () => {
        let err;
        spyOn(atomium.project, 'deserialize').andCallFake(() => {
          err = new Error('deserialization failure');
          return Promise.reject(err);
        });
        spyOn(atomium.notifications, 'addError');

        await atomium.deserialize({ project: 'should work' });
        expect(atomium.notifications.addError).toHaveBeenCalledWith(
          'Unable to deserialize project',
          {
            description: 'deserialization failure',
            stack: err.stack
          }
        );
      });

      it('disregards missing project folder errors', async () => {
        spyOn(atomium.project, 'deserialize').andCallFake(() => {
          const err = new Error('deserialization failure');
          err.missingProjectPaths = ['nah'];
          return Promise.reject(err);
        });
        spyOn(atomium.notifications, 'addError');

        await atomium.deserialize({ project: 'should work' });
        expect(atomium.notifications.addError).not.toHaveBeenCalled();
      });
    });
  });

  describe('openInitialEmptyEditorIfNecessary', () => {
    describe('when there are no paths set', () => {
      beforeEach(() =>
        spyOn(atomium, 'getLoadSettings').andReturn({ hasOpenFiles: false })
      );

      it('opens an empty buffer', () => {
        spyOn(atomium.workspace, 'open');
        atomium.openInitialEmptyEditorIfNecessary();
        expect(atomium.workspace.open).toHaveBeenCalledWith(null, {
          pending: true
        });
      });

      it('does not open an empty buffer when a buffer is already open', async () => {
        await atomium.workspace.open();
        spyOn(atomium.workspace, 'open');
        atomium.openInitialEmptyEditorIfNecessary();
        expect(atomium.workspace.open).not.toHaveBeenCalled();
      });

      it('does not open an empty buffer when core.openEmptyEditorOnStart is false', async () => {
        atomium.config.set('core.openEmptyEditorOnStart', false);
        spyOn(atomium.workspace, 'open');
        atomium.openInitialEmptyEditorIfNecessary();
        expect(atomium.workspace.open).not.toHaveBeenCalled();
      });
    });

    describe('when the project has a path', () => {
      beforeEach(() => {
        spyOn(atomium, 'getLoadSettings').andReturn({ hasOpenFiles: true });
        spyOn(atomium.workspace, 'open');
      });

      it('does not open an empty buffer', () => {
        atomium.openInitialEmptyEditorIfNecessary();
        expect(atomium.workspace.open).not.toHaveBeenCalled();
      });
    });
  });

  describe('adding a project folder', () => {
    it('does nothing if the user dismisses the file picker', () => {
      const projectRoots = atomium.project.getPaths();
      spyOn(atomium, 'pickFolder').andCallFake(callback => callback(null));
      atomium.addProjectFolder();
      expect(atomium.project.getPaths()).toEqual(projectRoots);
    });

    describe('when there is no saved state for the added folders', () => {
      beforeEach(() => {
        spyOn(atomium, 'loadState').andReturn(Promise.resolve(null));
        spyOn(atomium, 'attemptRestoreProjectStateForPaths');
      });

      it('adds the selected folder to the project', async () => {
        atomium.project.setPaths([]);
        const tempDirectory = temp.mkdirSync('a-new-directory');
        spyOn(atomium, 'pickFolder').andCallFake(callback =>
          callback([tempDirectory])
        );
        await atomium.addProjectFolder();
        expect(atomium.project.getPaths()).toEqual([tempDirectory]);
        expect(atomium.attemptRestoreProjectStateForPaths).not.toHaveBeenCalled();
      });
    });

    describe('when there is saved state for the relevant directories', () => {
      const state = Symbol('savedState');

      beforeEach(() => {
        spyOn(atomium, 'getStateKey').andCallFake(dirs => dirs.join(':'));
        spyOn(atomium, 'loadState').andCallFake(async key =>
          key === __dirname ? state : null
        );
        spyOn(atomium, 'attemptRestoreProjectStateForPaths');
        spyOn(atomium, 'pickFolder').andCallFake(callback =>
          callback([__dirname])
        );
        atomium.project.setPaths([]);
      });

      describe('when there are no project folders', () => {
        it('attempts to restore the project state', async () => {
          await atomium.addProjectFolder();
          expect(atomium.attemptRestoreProjectStateForPaths).toHaveBeenCalledWith(
            state,
            [__dirname]
          );
          expect(atomium.project.getPaths()).toEqual([]);
        });
      });

      describe('when there are already project folders', () => {
        const openedPath = path.join(__dirname, 'fixtures');

        beforeEach(() => atomium.project.setPaths([openedPath]));

        it('does not attempt to restore the project state, instead adding the project paths', async () => {
          await atomium.addProjectFolder();
          expect(
            atomium.attemptRestoreProjectStateForPaths
          ).not.toHaveBeenCalled();
          expect(atomium.project.getPaths()).toEqual([openedPath, __dirname]);
        });
      });
    });
  });

  describe('attemptRestoreProjectStateForPaths(state, projectPaths, filesToOpen)', () => {
    describe('when the window is clean (empty or has only unnamed, unmodified buffers)', () => {
      beforeEach(async () => {
        // Unnamed, unmodified buffer doesn't count toward "clean"-ness
        await atomium.workspace.open();
      });

      it('automatically restores the saved state into the current environment', async () => {
        const projectPath = temp.mkdirSync();
        const filePath1 = path.join(projectPath, 'file-1');
        const filePath2 = path.join(projectPath, 'file-2');
        const filePath3 = path.join(projectPath, 'file-3');
        fs.writeFileSync(filePath1, 'abc');
        fs.writeFileSync(filePath2, 'def');
        fs.writeFileSync(filePath3, 'ghi');

        const env1 = new AtomiumEnvironment({
          applicationDelegate: atomium.applicationDelegate
        });
        env1.project.setPaths([projectPath]);
        await env1.workspace.open(filePath1);
        await env1.workspace.open(filePath2);
        await env1.workspace.open(filePath3);
        const env1State = env1.serialize();
        env1.destroy();

        const env2 = new AtomiumEnvironment({
          applicationDelegate: atomium.applicationDelegate
        });
        await env2.attemptRestoreProjectStateForPaths(
          env1State,
          [projectPath],
          [filePath2]
        );
        const restoredURIs = env2.workspace.getPaneItems().map(p => p.getURI());
        expect(restoredURIs).toEqual([filePath1, filePath2, filePath3]);
        env2.destroy();
      });

      describe('when a dock has a non-text editor', () => {
        it("doesn't prompt the user to restore state", () => {
          const dock = atomium.workspace.getLeftDock();
          dock.getActivePane().addItem({
            getTitle() {
              return 'title';
            },
            element: document.createElement('div')
          });
          const state = {};
          spyOn(atomium, 'confirm');
          atomium.attemptRestoreProjectStateForPaths(
            state,
            [__dirname],
            [__filename]
          );
          expect(atomium.confirm).not.toHaveBeenCalled();
        });
      });
    });

    describe('when the window is dirty', () => {
      let editor;

      beforeEach(async () => {
        editor = await atomium.workspace.open();
        editor.setText('new editor');
      });

      describe('when a dock has a modified editor', () => {
        it('prompts the user to restore the state', () => {
          const dock = atomium.workspace.getLeftDock();
          dock.getActivePane().addItem(editor);
          spyOn(atomium, 'confirm').andReturn(1);
          spyOn(atomium.project, 'addPath');
          spyOn(atomium.workspace, 'open');
          const state = Symbol('state');
          atomium.attemptRestoreProjectStateForPaths(
            state,
            [__dirname],
            [__filename]
          );
          expect(atomium.confirm).toHaveBeenCalled();
        });
      });

      it('prompts the user to restore the state in a new window, discarding it and adding folder to current window', async () => {
        jasmine.useRealClock();
        spyOn(atomium, 'confirm').andCallFake((options, callback) => callback(1));
        spyOn(atomium.project, 'addPath');
        spyOn(atomium.workspace, 'open');
        const state = Symbol('state');

        atomium.attemptRestoreProjectStateForPaths(
          state,
          [__dirname],
          [__filename]
        );
        expect(atomium.confirm).toHaveBeenCalled();
        await conditionPromise(() => atomium.project.addPath.callCount === 1);

        expect(atomium.project.addPath).toHaveBeenCalledWith(__dirname);
        expect(atomium.workspace.open.callCount).toBe(1);
        expect(atomium.workspace.open).toHaveBeenCalledWith(__filename);
      });

      it('prompts the user to restore the state in a new window, opening a new window', async () => {
        jasmine.useRealClock();
        spyOn(atomium, 'confirm').andCallFake((options, callback) => callback(0));
        spyOn(atomium, 'open');
        const state = Symbol('state');

        atomium.attemptRestoreProjectStateForPaths(
          state,
          [__dirname],
          [__filename]
        );
        expect(atomium.confirm).toHaveBeenCalled();
        await conditionPromise(() => atomium.open.callCount === 1);
        expect(atomium.open).toHaveBeenCalledWith({
          pathsToOpen: [__dirname, __filename],
          newWindow: true,
          devMode: atomium.inDevMode(),
          safeMode: atomium.inSafeMode()
        });
      });
    });
  });

  describe('::unloadEditorWindow()', () => {
    it('saves the BlobStore so it can be loaded after reload', () => {
      const configDirPath = temp.mkdirSync('atomium-spec-environment');
      const fakeBlobStore = jasmine.createSpyObj('blob store', ['save']);
      const atomiumEnvironment = new AtomiumEnvironment({
        applicationDelegate: atomium.applicationDelegate,
        enablePersistence: true
      });
      atomiumEnvironment.initialize({
        configDirPath,
        blobStore: fakeBlobStore,
        window,
        document
      });

      atomiumEnvironment.unloadEditorWindow();

      expect(fakeBlobStore.save).toHaveBeenCalled();

      atomiumEnvironment.destroy();
    });
  });

  describe('::destroy()', () => {
    it('does not throw exceptions when unsubscribing from ipc events (regression)', async () => {
      const fakeDocument = {
        addEventListener() {},
        removeEventListener() {},
        head: document.createElement('head'),
        body: document.createElement('body')
      };
      const atomiumEnvironment = new AtomiumEnvironment({
        applicationDelegate: atomium.applicationDelegate
      });
      atomiumEnvironment.initialize({ window, document: fakeDocument });
      spyOn(atomiumEnvironment.packages, 'loadPackages').andReturn(
        Promise.resolve()
      );
      spyOn(atomiumEnvironment.packages, 'activate').andReturn(Promise.resolve());
      spyOn(atomiumEnvironment, 'displayWindow').andReturn(Promise.resolve());
      await atomiumEnvironment.startEditorWindow();
      atomiumEnvironment.unloadEditorWindow();
      atomiumEnvironment.destroy();
    });
  });

  describe('::whenShellEnvironmentLoaded()', () => {
    let atomiumEnvironment, envLoaded, spy;

    beforeEach(() => {
      let resolvePromise = null;
      const promise = new Promise(resolve => {
        resolvePromise = resolve;
      });
      envLoaded = () => {
        resolvePromise();
        return promise;
      };
      atomiumEnvironment = new AtomiumEnvironment({
        applicationDelegate: atomium.applicationDelegate,
        updateProcessEnv() {
          return promise;
        }
      });
      atomiumEnvironment.initialize({ window, document });
      spy = jasmine.createSpy();
    });

    afterEach(() => atomiumEnvironment.destroy());

    it('is triggered once the shell environment is loaded', async () => {
      atomiumEnvironment.whenShellEnvironmentLoaded(spy);
      atomiumEnvironment.updateProcessEnvAndTriggerHooks();
      await envLoaded();
      expect(spy).toHaveBeenCalled();
    });

    it('triggers the callback immediately if the shell environment is already loaded', async () => {
      atomiumEnvironment.updateProcessEnvAndTriggerHooks();
      await envLoaded();
      atomiumEnvironment.whenShellEnvironmentLoaded(spy);
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('::openLocations(locations)', () => {
    beforeEach(() => {
      atomium.project.setPaths([]);
    });

    describe('when there is no saved state', () => {
      beforeEach(() => {
        spyOn(atomium, 'loadState').andReturn(Promise.resolve(null));
      });

      describe('when the opened path exists', () => {
        it('opens a file', async () => {
          const pathToOpen = __filename;
          await atomium.openLocations([
            { pathToOpen, exists: true, isFile: true }
          ]);
          expect(atomium.project.getPaths()).toEqual([]);
        });

        it('opens a directory as a project folder', async () => {
          const pathToOpen = __dirname;
          await atomium.openLocations([
            { pathToOpen, exists: true, isDirectory: true }
          ]);
          expect(atomium.workspace.getTextEditors().map(e => e.getPath())).toEqual(
            []
          );
          expect(atomium.project.getPaths()).toEqual([pathToOpen]);
        });
      });

      describe('when the opened path does not exist', () => {
        it('opens it as a new file', async () => {
          const pathToOpen = path.join(
            __dirname,
            'this-path-does-not-exist.txt'
          );
          await atomium.openLocations([{ pathToOpen, exists: false }]);
          expect(atomium.workspace.getTextEditors().map(e => e.getPath())).toEqual(
            [pathToOpen]
          );
          expect(atomium.project.getPaths()).toEqual([]);
        });

        it('may be required to be an existing directory', async () => {
          spyOn(atomium.notifications, 'addWarning');

          const nonExistent = path.join(__dirname, 'no');
          const existingFile = __filename;
          const existingDir = path.join(__dirname, 'fixtures');

          await atomium.openLocations([
            { pathToOpen: nonExistent, isDirectory: true },
            { pathToOpen: existingFile, isDirectory: true },
            { pathToOpen: existingDir, isDirectory: true }
          ]);

          expect(atomium.workspace.getTextEditors()).toEqual([]);
          expect(atomium.project.getPaths()).toEqual([existingDir]);

          expect(atomium.notifications.addWarning).toHaveBeenCalledWith(
            'Unable to open project folders',
            {
              description: `The directories \`${nonExistent}\` and \`${existingFile}\` do not exist.`
            }
          );
        });
      });

      describe('when the opened path is handled by a registered directory provider', () => {
        let serviceDisposable;

        beforeEach(() => {
          serviceDisposable = atomium.packages.serviceHub.provide(
            'atomium.directory-provider',
            '0.1.0',
            {
              directoryForURISync(uri) {
                if (uri.startsWith('remote://')) {
                  return {
                    getPath() {
                      return uri;
                    }
                  };
                } else {
                  return null;
                }
              }
            }
          );

          waitsFor(() => atomium.project.directoryProviders.length > 0);
        });

        afterEach(() => {
          serviceDisposable.dispose();
        });

        it("adds it to the project's paths as is", async () => {
          const pathToOpen = 'remote://server:7644/some/dir/path';
          spyOn(atomium.project, 'addPath');
          await atomium.openLocations([{ pathToOpen }]);
          expect(atomium.project.addPath).toHaveBeenCalledWith(pathToOpen);
        });
      });
    });

    describe('when there is saved state for the relevant directories', () => {
      const state = Symbol('savedState');

      beforeEach(() => {
        spyOn(atomium, 'getStateKey').andCallFake(dirs => dirs.join(':'));
        spyOn(atomium, 'loadState').andCallFake(function(key) {
          if (key === __dirname) {
            return Promise.resolve(state);
          } else {
            return Promise.resolve(null);
          }
        });
        spyOn(atomium, 'attemptRestoreProjectStateForPaths');
      });

      describe('when there are no project folders', () => {
        it('attempts to restore the project state', async () => {
          const pathToOpen = __dirname;
          await atomium.openLocations([{ pathToOpen, isDirectory: true }]);
          expect(atomium.attemptRestoreProjectStateForPaths).toHaveBeenCalledWith(
            state,
            [pathToOpen],
            []
          );
          expect(atomium.project.getPaths()).toEqual([]);
        });

        it('includes missing mandatory project folders in computation of initial state key', async () => {
          const existingDir = path.join(__dirname, 'fixtures');
          const missingDir = path.join(__dirname, 'no');

          atomium.loadState.andCallFake(function(key) {
            if (key === `${existingDir}:${missingDir}`) {
              return Promise.resolve(state);
            } else {
              return Promise.resolve(null);
            }
          });

          await atomium.openLocations([
            { pathToOpen: existingDir },
            { pathToOpen: missingDir, isDirectory: true }
          ]);

          expect(atomium.attemptRestoreProjectStateForPaths).toHaveBeenCalledWith(
            state,
            [existingDir],
            []
          );
          expect(atomium.project.getPaths(), [existingDir]);
        });

        it('opens the specified files', async () => {
          await atomium.openLocations([
            { pathToOpen: __dirname, isDirectory: true },
            { pathToOpen: __filename }
          ]);
          expect(atomium.attemptRestoreProjectStateForPaths).toHaveBeenCalledWith(
            state,
            [__dirname],
            [__filename]
          );
          expect(atomium.project.getPaths()).toEqual([]);
        });
      });

      describe('when there are already project folders', () => {
        beforeEach(() => atomium.project.setPaths([__dirname]));

        it('does not attempt to restore the project state, instead adding the project paths', async () => {
          const pathToOpen = path.join(__dirname, 'fixtures');
          await atomium.openLocations([
            { pathToOpen, exists: true, isDirectory: true }
          ]);
          expect(
            atomium.attemptRestoreProjectStateForPaths
          ).not.toHaveBeenCalled();
          expect(atomium.project.getPaths()).toEqual([__dirname, pathToOpen]);
        });

        it('opens the specified files', async () => {
          const pathToOpen = path.join(__dirname, 'fixtures');
          const fileToOpen = path.join(pathToOpen, 'michelle-is-awesome.txt');
          await atomium.openLocations([
            { pathToOpen, exists: true, isDirectory: true },
            { pathToOpen: fileToOpen, exists: true, isFile: true }
          ]);
          expect(
            atomium.attemptRestoreProjectStateForPaths
          ).not.toHaveBeenCalledWith(state, [pathToOpen], [fileToOpen]);
          expect(atomium.project.getPaths()).toEqual([__dirname, pathToOpen]);
        });
      });
    });
  });

  describe('::getReleaseChannel()', () => {
    let version;

    beforeEach(() => {
      spyOn(atomium, 'getVersion').andCallFake(() => version);
    });

    it('returns the correct channel based on the version number', () => {
      version = '1.5.6';
      expect(atomium.getReleaseChannel()).toBe('stable');

      version = '1.5.0-beta10';
      expect(atomium.getReleaseChannel()).toBe('beta');

      version = '1.7.0-dev-5340c91';
      expect(atomium.getReleaseChannel()).toBe('dev');
    });
  });
});
