import * as assert from 'assert';
import { BrowserQRCodeReader } from '../../browser/BrowserQRCodeReader';

describe('BrowserCodeReader', () => {
  describe('camera and listener cleanup', () => {
    function fakeStream(kinds: string[]) {
      const tracks = kinds.map(kind => ({ kind, stop: jest.fn() }));
      return {
        tracks,
        stream: {
          getTracks: () => tracks,
          getVideoTracks: () => tracks.filter(t => t.kind === 'video'),
        } as unknown as MediaStream,
      };
    }

    function fakeVideo() {
      const listeners: Array<[string, unknown]> = [];
      return {
        listeners,
        element: {
          src: '',
          srcObject: null as unknown,
          currentTime: 0,
          paused: true,
          ended: false,
          readyState: 0,
          setAttribute: jest.fn(),
          removeAttribute: jest.fn(),
          play: jest.fn(() => Promise.resolve()),
          addEventListener: jest.fn((type: string, fn: unknown) => listeners.push([type, fn])),
          removeEventListener: jest.fn((type: string, fn: unknown) => {
            const i = listeners.findIndex(([t, f]) => t === type && f === fn);
            if (i >= 0) listeners.splice(i, 1);
          }),
        },
      };
    }

    afterEach(() => {
      delete (globalThis as any).document;
    });

    it('stops the camera when the video element cannot be found', async () => {
      (globalThis as any).document = { getElementById: () => null };
      const { stream, tracks } = fakeStream(['video']);
      const reader = new BrowserQRCodeReader();

      let error: unknown;
      try {
        await reader.decodeFromStream(stream, 'no-such-video', () => undefined);
      } catch (e) {
        error = e;
      }
      assert.match(String((error as Error).message), /not found/);
      assert.strictEqual(tracks[0].stop.mock.calls.length, 1, 'camera track must be stopped');
    });

    it('reset() stops every track, including audio', () => {
      const { stream, tracks } = fakeStream(['video', 'audio']);
      const reader = new BrowserQRCodeReader();
      (reader as any).stream = stream;

      reader.reset();

      tracks.forEach(t => assert.strictEqual(t.stop.mock.calls.length, 1, `${t.kind} track must be stopped`));
    });

    it('reset() removes every listener it added to the video element', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const video = fakeVideo();
      const reader = new BrowserQRCodeReader();

      (reader as any).playVideoOnLoad(video.element, () => undefined);
      (reader as any).videoElement = video.element;
      assert.ok(video.listeners.length > 0);

      reader.reset();

      assert.deepStrictEqual(video.listeners.map(([type]) => type), []);
      jest.restoreAllMocks();
    });
  });
});
