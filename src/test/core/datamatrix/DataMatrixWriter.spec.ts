import { BarcodeFormat, DataMatrixWriter, EncodeHintType } from '@zxing/library';
import Decoder from '../../../core/datamatrix/decoder/Decoder';

describe('DataMatrixWriter', () => {
  const writer = new DataMatrixWriter();
  const encode = (contents: string, hints?: Map<EncodeHintType, unknown>) =>
    writer.encode(contents, BarcodeFormat.DATA_MATRIX, 0, 0, hints);

  it.each(['中', '😀'])('rejects %s outside ISO-8859-1 in standard mode', contents => {
    expect(() => encode(contents)).toThrow(/outside ISO-8859-1/);
  });

  it.each([' ', '  ', '£ÿ'])('preserves valid data %j', contents => {
    expect(new Decoder().decode(encode(contents)).getText()).toBe(contents);
  });

  it('rejects an empty string', () => {
    expect(() => encode('')).toThrow('Found empty contents');
  });

  it.each([
    [EncodeHintType.FORCE_C40, false],
    [EncodeHintType.FORCE_C40, 'false'],
    [EncodeHintType.DATA_MATRIX_COMPACT, false],
    [EncodeHintType.DATA_MATRIX_COMPACT, 'false'],
  ])('leaves hint %s disabled when passed %p', (hint, value) => {
    expect(encode('k', new Map<EncodeHintType, unknown>([[hint, value]]))).toEqual(encode('k'));
  });

  it('still honors an enabled C40 hint', () => {
    const forced = encode('k', new Map([[EncodeHintType.FORCE_C40, true]]));
    expect(forced.equals(encode('k'))).toBe(false);
    expect(encode('k', new Map([[EncodeHintType.FORCE_C40, 'TRUE']]))).toEqual(forced);
  });
});
