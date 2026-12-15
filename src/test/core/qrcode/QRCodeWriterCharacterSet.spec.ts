import * as assert from 'assert';
import {
  BarcodeFormat,
  DecodeHintType,
  EncodeHintType,
  QRCodeReader,
  QRCodeWriter,
  WriterException,
} from '@zxing/library';
import StringEncoding from '../../../core/util/StringEncoding';
import bitMatrixToBinaryBitmap from '../util/bitMatrixToBinaryBitmap';

// Round trips through the writer and the reader with the built-in encoder (no customEncoder).
// Before the fix, an ISO-8859-1 hint wrote the ISO-8859-1 ECI followed by UTF-8 bytes,
// so "Café" read back as "CafÃ©".
describe('QRCodeWriter character sets (built-in encoder)', () => {
  beforeAll(() => {
    StringEncoding.customEncoder = undefined;
  });

  function roundTrip(text: string, characterSet?: string): string {
    const hints = new Map<EncodeHintType, any>();
    if (characterSet) {
      hints.set(EncodeHintType.CHARACTER_SET, characterSet);
    }
    const matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 200, 200, hints);
    const decodeHints = new Map<DecodeHintType, any>([[DecodeHintType.PURE_BARCODE, true]]);
    return new QRCodeReader().decode(bitMatrixToBinaryBitmap(matrix), decodeHints).getText();
  }

  it('reads back ISO-8859-1 text written with an ISO-8859-1 hint', () => {
    assert.strictEqual(roundTrip('Café crème ½ÿ', 'ISO-8859-1'), 'Café crème ½ÿ');
  });

  it('reads back UTF-8 text with no hint and with a UTF-8 hint', () => {
    assert.strictEqual(roundTrip('Café € こんにちは'), 'Café € こんにちは');
    assert.strictEqual(roundTrip('Café € こんにちは', 'UTF-8'), 'Café € こんにちは');
  });

  it('fails clearly instead of writing a code that reads back wrong', () => {
    assert.throws(() => roundTrip('5 €', 'ISO-8859-1'), (e: Error) => e instanceof WriterException && /U\+20AC/.test(e.message));
    assert.throws(() => roundTrip('Zoë', 'windows-1252'), (e: Error) => e instanceof WriterException && /U\+00EB/.test(e.message));
    // A Shift_JIS hint without a customEncoder: before the fix the code was written in byte
    // mode with the UTF-8 bytes of the text, labelled Shift_JIS, and read back as '縺ゅ＞'.
    assert.throws(() => roundTrip('あい', 'Shift_JIS'), WriterException);
  });

  it('still writes ASCII text under other single-byte hints', () => {
    assert.strictEqual(roundTrip('Hello 123', 'windows-1252'), 'Hello 123');
  });
});
