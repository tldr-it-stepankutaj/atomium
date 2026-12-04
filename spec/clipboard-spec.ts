// @ts-nocheck
describe('Clipboard', () => {
  describe('write(text, metadata) and read()', () => {
    it('writes and reads text to/from the native clipboard', () => {
      expect(atomium.clipboard.read()).toBe('initial clipboard content');
      atomium.clipboard.write('next');
      expect(atomium.clipboard.read()).toBe('next');
    });

    it('returns metadata if the item on the native clipboard matches the last written item', () => {
      atomium.clipboard.write('next', { meta: 'data' });
      expect(atomium.clipboard.read()).toBe('next');
      expect(atomium.clipboard.readWithMetadata().text).toBe('next');
      expect(atomium.clipboard.readWithMetadata().metadata).toEqual({
        meta: 'data'
      });
    });
  });

  describe('line endings', () => {
    let originalPlatform = process.platform;

    const eols = new Map([
      ['win32', '\r\n'],
      ['darwin', '\n'],
      ['linux', '\n']
    ]);
    for (let [platform, eol] of eols) {
      it(`converts line endings to the OS's native line endings on ${platform}`, () => {
        Object.defineProperty(process, 'platform', { value: platform });

        atomium.clipboard.write('next\ndone\r\n\n', { meta: 'data' });
        expect(atomium.clipboard.readWithMetadata()).toEqual({
          text: `next${eol}done${eol}${eol}`,
          metadata: { meta: 'data' }
        });

        Object.defineProperty(process, 'platform', { value: originalPlatform });
      });
    }
  });
});
