import * as assert from 'assert';
import StringEncoding from '../../../core/util/StringEncoding';
import CharacterSetECI from '../../../core/common/CharacterSetECI';
import UnsupportedOperationException from '../../../core/UnsupportedOperationException';

// Without a customEncoder, encode() used to return UTF-8 bytes whatever charset was asked
// for, so a QR code with an ISO-8859-1 ECI held UTF-8 bytes that every reader misread.
describe('StringEncoding.encode (built-in encoder)', () => {
  beforeAll(() => {
    StringEncoding.customEncoder = undefined;
  });

  const bytes = (s: string, encoding: any) => Array.from(StringEncoding.encode(s, encoding));

  it('encodes UTF-8 as before', () => {
    assert.deepStrictEqual(bytes('Café', 'UTF-8'), [0x43, 0x61, 0x66, 0xC3, 0xA9]);
    assert.deepStrictEqual(bytes('Café', 'utf8'), [0x43, 0x61, 0x66, 0xC3, 0xA9]);
    assert.deepStrictEqual(bytes('Café', CharacterSetECI.UTF8), [0x43, 0x61, 0x66, 0xC3, 0xA9]);
  });

  it('encodes ISO-8859-1 one byte per character, under any of its names', () => {
    const expected = [0x43, 0x61, 0x66, 0xE9, 0x20, 0xBD, 0xFF];
    assert.deepStrictEqual(bytes('Café ½ÿ', 'ISO-8859-1'), expected);
    assert.deepStrictEqual(bytes('Café ½ÿ', 'ISO8859_1'), expected);
    assert.deepStrictEqual(bytes('Café ½ÿ', CharacterSetECI.ISO8859_1), expected);
  });

  it('refuses characters ISO-8859-1 does not have', () => {
    assert.throws(
      () => StringEncoding.encode('5 €', 'ISO-8859-1'),
      (e: Error) => e instanceof UnsupportedOperationException && /U\+20AC \(position 2\)/.test(e.message));
  });

  it('writes plain ASCII in other single-byte charsets, and refuses the rest', () => {
    assert.deepStrictEqual(bytes('Hi 1', 'windows-1252'), [0x48, 0x69, 0x20, 0x31]);
    assert.deepStrictEqual(bytes('Hi 1', 'Shift_JIS'), [0x48, 0x69, 0x20, 0x31]);
    assert.throws(() => StringEncoding.encode('é', 'windows-1252'), UnsupportedOperationException);
    assert.throws(() => StringEncoding.encode('あ', 'Shift_JIS'), UnsupportedOperationException);
  });

  it('refuses UTF-16, whose ASCII is not one byte per character', () => {
    assert.throws(() => StringEncoding.encode('A', 'UTF-16BE'), UnsupportedOperationException);
    assert.throws(() => StringEncoding.encode('A', CharacterSetECI.UnicodeBigUnmarked), UnsupportedOperationException);
  });

  it('still uses a customEncoder when one is set', () => {
    StringEncoding.customEncoder = () => new Uint8Array([1, 2, 3]);
    try {
      assert.deepStrictEqual(bytes('€', 'windows-1252'), [1, 2, 3]);
    } finally {
      StringEncoding.customEncoder = undefined;
    }
  });

  it('returns UTF-8 bytes, not their Base64 text, where TextEncoder is missing', () => {
    const textEncoder = (globalThis as any).TextEncoder;
    (globalThis as any).TextEncoder = undefined;
    try {
      assert.deepStrictEqual(bytes('Café', 'UTF-8'), [0x43, 0x61, 0x66, 0xC3, 0xA9]);
    } finally {
      (globalThis as any).TextEncoder = textEncoder;
    }
  });
});
