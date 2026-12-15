import * as assert from 'assert';
import {
  BarcodeFormat,
  BitMatrix,
  DataMatrixReader,
  DataMatrixWriter,
  EncodeHintType,
} from '@zxing/library';
import bitMatrixToBinaryBitmap from '../util/bitMatrixToBinaryBitmap';

// The writer's output has one pixel per module; the reader needs a few, as a camera image would.
function scaleUp(matrix: BitMatrix, scale: number): BitMatrix {
  const scaled = new BitMatrix(matrix.getWidth() * scale, matrix.getHeight() * scale);
  for (let y = 0; y < matrix.getHeight(); y++) {
    for (let x = 0; x < matrix.getWidth(); x++) {
      if (matrix.get(x, y)) {
        scaled.setRegion(x * scale, y * scale, scale, scale);
      }
    }
  }
  return scaled;
}

function encode(text: string, hints?: [EncodeHintType, unknown][]): BitMatrix {
  return new DataMatrixWriter().encode(text, BarcodeFormat.DATA_MATRIX, 0, 0, new Map(hints || []));
}

function read(matrix: BitMatrix): string {
  return new DataMatrixReader().decode(bitMatrixToBinaryBitmap(scaleUp(matrix, 6), 24)).getText();
}

describe('DataMatrixWriter hints', () => {

  it('forces C40 for FORCE_C40 true or "true"', () => {
    assert.strictEqual(encode('hello world 123').getWidth(), 16);
    for (const value of [true, 'true', 'TRUE']) {
      const matrix = encode('hello world 123', [[EncodeHintType.FORCE_C40, value]]);
      assert.strictEqual(matrix.getWidth(), 18, String(value));
      assert.strictEqual(read(matrix), 'hello world 123');
    }
  });

  // Before the fix, forced C40 wrote some characters twice ('AB' read back as 'ABAB') and threw
  // "Unexpected case. Please report!" for others ('A', 'ABCD').
  it('reads back forced C40 codes for texts of every length', () => {
    for (const source of ['ABCDEFGHIJKLMNOPQRSTUVWX', 'hello world 0123456789']) {
      for (let n = 1; n <= source.length; n++) {
        const text = source.slice(0, n);
        assert.strictEqual(read(encode(text, [[EncodeHintType.FORCE_C40, true]])), text, text);
      }
    }
  });
});
