import { CharacterSetECI, ZXingStringEncoding } from '@zxing/library';

describe('ISO-8859-1 decoding', () => {
  it('preserves every byte as the corresponding Unicode code point', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    const decoded = ZXingStringEncoding.decode(bytes, CharacterSetECI.ISO8859_1);

    expect(Array.from(decoded, c => c.charCodeAt(0))).toEqual(Array.from(bytes));
  });

  it('distinguishes a Latin-1 label from Windows-1252', () => {
    const bytes = Uint8Array.of(0x82, 0x9c);

    expect(ZXingStringEncoding.decode(bytes, 'iso-8859-1')).toBe('\u0082\u009c');
    expect(ZXingStringEncoding.decode(bytes, 'windows-1252')).toBe('\u201a\u0153');
  });
});
