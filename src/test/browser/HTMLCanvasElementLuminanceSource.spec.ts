import * as assert from 'assert';
import { HTMLCanvasElementLuminanceSource } from '../../browser/HTMLCanvasElementLuminanceSource';

/** A 2x1 canvas stand-in: one black and one white opaque pixel. */
function fakeCanvas(): HTMLCanvasElement {
  const data = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
  return {
    width: 2,
    height: 1,
    getContext: () => ({ getImageData: () => ({ data }) }),
  } as unknown as HTMLCanvasElement;
}

function isInverted(source: HTMLCanvasElementLuminanceSource): boolean {
  const matrix = source.getMatrix();
  // Not inverted: the black pixel reads dark (0) and the white one light (255).
  return matrix[0] > matrix[1];
}

describe('HTMLCanvasElementLuminanceSource', () => {
  it('never inverts a source built without auto-invert', () => {
    for (let i = 0; i < 4; i++) {
      assert.strictEqual(isInverted(new HTMLCanvasElementLuminanceSource(fakeCanvas(), false)), false);
    }
  });

  it('alternates inversion across video frames', () => {
    const seen: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(isInverted(new HTMLCanvasElementLuminanceSource(fakeCanvas(), true)));
    }
    assert.deepStrictEqual(seen, [seen[0], !seen[0], seen[0], !seen[0]]);
  });

  it('keeps alternating when every missed frame is retried with a plain source', () => {
    // BrowserCodeReader.decode(): HybridBinarizer on an auto-invert source, then on a
    // miss a GlobalHistogramBinarizer retry on a second, non-inverting source.
    const hybrid: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      hybrid.push(isInverted(new HTMLCanvasElementLuminanceSource(fakeCanvas(), true)));
      assert.strictEqual(isInverted(new HTMLCanvasElementLuminanceSource(fakeCanvas(), false)), false);
    }
    assert.ok(hybrid.includes(true) && hybrid.includes(false), 'both normal and inverted frames must reach HybridBinarizer');
    assert.deepStrictEqual(hybrid, [hybrid[0], !hybrid[0], hybrid[0], !hybrid[0]]);
  });

  it('reuses a large enough buffer', () => {
    const buffer = new Uint8ClampedArray(8);
    const source = new HTMLCanvasElementLuminanceSource(fakeCanvas(), false, buffer);
    assert.strictEqual(source.getMatrix(), buffer);
  });
});
