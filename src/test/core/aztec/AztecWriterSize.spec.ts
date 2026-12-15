import * as assert from 'assert';
import { AztecCodeReader, AztecCodeWriter, BarcodeFormat } from '@zxing/library';
import bitMatrixToBinaryBitmap from '../util/bitMatrixToBinaryBitmap';

// Sizes that are not a whole multiple of the symbol. Before the fix the module size and the
// padding were fractions, and BitMatrix.setRegion() threw "The region must fit inside the
// matrix" (or drew a distorted symbol).
describe('AztecWriter output sizes', () => {

  function encodeAndRead(text: string, width: number, height: number): string {
    const matrix = new AztecCodeWriter().encode(text, BarcodeFormat.AZTEC, width, height);
    assert.strictEqual(matrix.getWidth(), width);
    assert.strictEqual(matrix.getHeight(), height);
    return new AztecCodeReader().decode(bitMatrixToBinaryBitmap(matrix)).getText();
  }

  it('renders and reads back at a square size the symbol does not divide', () => {
    assert.strictEqual(encodeAndRead('Cafe', 100, 100), 'Cafe');
  });

  it('renders and reads back at an odd, non-square size', () => {
    assert.strictEqual(encodeAndRead('Hello Aztec', 77, 93), 'Hello Aztec');
  });

  it('draws every module as a whole number of pixels', () => {
    const natural = new AztecCodeWriter().encode('Cafe', BarcodeFormat.AZTEC, 0, 0);
    const size = natural.getWidth();
    const scaled = new AztecCodeWriter().encode('Cafe', BarcodeFormat.AZTEC, size * 3 + 2, size * 3 + 2);
    // Module size 3 and a 1-pixel margin on every side.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (let dy = 0; dy < 3; dy++) {
          for (let dx = 0; dx < 3; dx++) {
            assert.strictEqual(scaled.get(1 + 3 * x + dx, 1 + 3 * y + dy), natural.get(x, y), `module ${x},${y}`);
          }
        }
      }
    }
  });
});
