import * as assert from 'assert';
import {
  BarcodeFormat,
  BinaryBitmap,
  ChecksumException,
  DecodeHintType,
  FormatException,
  HybridBinarizer,
  MultiFormatReader,
  NotFoundException,
  QRCodeWriter,
  RGBLuminanceSource,
} from '@zxing/library';
import DataMatrixReader from '../../core/datamatrix/DataMatrixReader';
import DataMatrixDecodedBitStreamParser from '../../core/datamatrix/decoder/DecodedBitStreamParser';
import PDF417DecodedBitStreamParser from '../../core/pdf417/decoder/DecodedBitStreamParser';
import PDF417ScanningDecoder from '../../core/pdf417/decoder/PDF417ScanningDecoder';

/**
 * Inputs found by fuzzing that made decoders throw something other than
 * NotFoundException / FormatException / ChecksumException. Scanning loops only
 * expect those three, so anything else can stop a scan (BrowserCodeReader's
 * continuous loop stops on it) or escape to an application's error handler.
 * Every input here can be printed as a barcode.
 */

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
}

function assertReaderFailure(error: unknown, expected: new (...args: any[]) => unknown = FormatException): void {
  assert.notStrictEqual(error, undefined, 'expected the decoder to reject the input');
  const isReaderFailure =
    error instanceof NotFoundException || error instanceof FormatException || error instanceof ChecksumException;
  assert.ok(isReaderFailure, `expected a reader exception, got ${String(error)}`);
  assert.ok(error instanceof expected, `expected ${expected.name}, got ${String(error)}`);
}

function bitmapFromLuminance(lum: Uint8ClampedArray, width: number, height: number): BinaryBitmap {
  return new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, width, height)));
}

function qrBitmap(text: string): BinaryBitmap {
  const matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 150, 150, null);
  const w = matrix.getWidth();
  const h = matrix.getHeight();
  const lum = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      lum[y * w + x] = matrix.get(x, y) ? 0 : 255;
    }
  }
  return bitmapFromLuminance(lum, w, h);
}

describe('Malformed barcode input', () => {

  describe('PDF417 Macro PDF417 control block', () => {
    it('rejects an optional-field marker that is the last data codeword', () => {
      // 923 is the last data codeword; the field type would be read from error correction.
      assertReaderFailure(thrownBy(() =>
        PDF417DecodedBitStreamParser.decode(Int32Array.from([5, 928, 1, 106, 923, 3, 0]), '0')));
    });

    it('rejects the same layout after error correction succeeds', () => {
      assertReaderFailure(thrownBy(() =>
        (PDF417ScanningDecoder as any).decodeCodewords(Int32Array.from([6, 928, 1, 106, 900, 923, 3, 44]), 0, new Int32Array(0))));
    });

    it('does not treat an error-correction codeword of 923 as optional fields', () => {
      // No file ID and an error-correction codeword equal to 923: previously RangeError.
      assertReaderFailure(thrownBy(() =>
        PDF417DecodedBitStreamParser.decode(Int32Array.from([4, 928, 1, 106, 923, 0]), '0')));
    });

    it('rejects that layout after error correction succeeds', () => {
      assertReaderFailure(thrownBy(() =>
        (PDF417ScanningDecoder as any).decodeCodewords(Int32Array.from([4, 928, 1, 762, 923, 603]), 0, new Int32Array(0))));
    });
  });

  describe('DataMatrix Base 256 segment', () => {
    it('rejects a two-byte length that runs past the end of the data', () => {
      // 'A', Base 256 latch, then a first length byte meaning "two-byte length" with nothing after it.
      assertReaderFailure(thrownBy(() =>
        DataMatrixDecodedBitStreamParser.decode(Uint8Array.from([0x42, 0xE7, 0xBB]))));
    });
  });

  describe('DataMatrixReader with PURE_BARCODE', () => {
    it('reports NotFound for a bar thinner than one module', () => {
      const width = 60;
      const height = 30;
      const lum = new Uint8ClampedArray(width * height).fill(255);
      for (let y = 10; y <= 12; y++) {
        for (let x = 10; x <= 39; x++) {
          lum[y * width + x] = 0;
        }
      }
      const hints = new Map<DecodeHintType, any>([[DecodeHintType.PURE_BARCODE, true]]);
      assertReaderFailure(
        thrownBy(() => new DataMatrixReader().decode(bitmapFromLuminance(lum, width, height), hints)),
        NotFoundException);
    });
  });

  describe('MultiFormatReader', () => {
    it('decodes without hints on a fresh instance', () => {
      assert.strictEqual(new MultiFormatReader().decode(qrBitmap('no hints')).getText(), 'no hints');
    });

    it('applies hints changed in place between calls', () => {
      const reader = new MultiFormatReader();
      const hints = new Map<DecodeHintType, any>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.DATA_MATRIX]]]);
      const bitmap = qrBitmap('in place');
      assertReaderFailure(thrownBy(() => reader.decode(bitmap, hints)), NotFoundException);

      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
      assert.strictEqual(reader.decode(bitmap, hints).getText(), 'in place');
    });

    it('does not log when readers simply find nothing', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      try {
        const blank = bitmapFromLuminance(new Uint8ClampedArray(100 * 100).fill(255), 100, 100);
        assertReaderFailure(thrownBy(() => new MultiFormatReader().decode(blank, new Map())), NotFoundException);
        assert.strictEqual(warn.mock.calls.length, 0);
      } finally {
        warn.mockRestore();
      }
    });
  });
});
