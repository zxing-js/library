import UnsupportedOperationException from '../UnsupportedOperationException';
import CharacterSetECI from '../common/CharacterSetECI';

/**
 * Responsible for en/decoding strings.
 */
export default class StringEncoding {

  /**
   * Allows the user to set a custom decoding function
   * so more encoding formats the native ones can be supported.
   */
  public static customDecoder: (bytes: Uint8Array, encodingName: string) => string;

  /**
   * Allows the user to set a custom encoding function
   * so more encoding formats the native ones can be supported.
   */
  public static customEncoder: (s: string, encodingName: string) => Uint8Array;

  /**
   * Decodes some Uint8Array to a string format.
   */
  public static decode(bytes: Uint8Array, encoding: string | CharacterSetECI): string {

    const encodingName = this.encodingName(encoding);

    if (this.customDecoder) {
      return this.customDecoder(bytes, encodingName);
    }

    // Increases browser support.
    if (typeof TextDecoder === 'undefined' || this.shouldDecodeOnFallback(encodingName)) {
      return this.decodeFallback(bytes, encodingName);
    }

    return new TextDecoder(encodingName).decode(bytes);
  }

  /**
   * Checks if the decoding method should use the fallback for decoding.
   * Node.js 18+ supports ISO-8859-1 natively via TextDecoder, so no fallback
   * is needed for supported Node versions.
   *
   * @param encodingName
   */
  private static shouldDecodeOnFallback(encodingName: string): boolean {
    return false;
  }

  /**
   * Encodes some string into a Uint8Array.
   */
  public static encode(s: string, encoding: string | CharacterSetECI): Uint8Array {

    const encodingName = this.encodingName(encoding);

    if (this.customEncoder) {
      return this.customEncoder(s, encodingName);
    }

    // TextEncoder only encodes to UTF-8 (encoding.spec.whatwg.org).
    if (/^utf-?8$/i.test(encodingName)) {
      // Increases browser support.
      if (typeof TextEncoder === 'undefined') {
        return this.encodeFallback(s);
      }
      return new TextEncoder().encode(s);
    }

    // Every other charset is written one byte per character, up to the highest code point
    // whose byte is the code point itself. Anything above it would need a lookup table:
    // refuse it rather than write UTF-8 bytes under another charset's name, which every
    // reader decodes wrongly.
    const limit = this.directByteLimit(encodingName);
    const bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c > limit) {
        const codePoint = 'U+' + c.toString(16).toUpperCase().padStart(4, '0');
        throw new UnsupportedOperationException(
          `Cannot encode ${codePoint} (position ${i}) as ${encodingName} without ` +
          'StringEncoding.customEncoder: only UTF-8 and ISO-8859-1 are built in');
      }
      bytes[i] = c;
    }
    return bytes;
  }

  /**
   * Returns the highest code point that `encodingName` stores as a single byte equal to the
   * code point: 0xFF for ISO-8859-1, -1 for UTF-16 and UTF-32 (no character qualifies), and
   * 0x7F for every other charset, which all keep ASCII as is.
   */
  private static directByteLimit(encodingName: string): number {
    if (/^(utf-?(16|32)|ucs-?2|unicodebig)/i.test(encodingName)) {
      return -1;
    }
    let characterSet: CharacterSetECI;
    try {
      characterSet = CharacterSetECI.getCharacterSetECIByName(encodingName);
    } catch (e) {
      return 0x7F;
    }
    if (characterSet.equals(CharacterSetECI.ISO8859_1)) {
      return 0xFF;
    }
    if (characterSet.equals(CharacterSetECI.UnicodeBigUnmarked)) {
      return -1;
    }
    return 0x7F;
  }

  private static isBrowser(): boolean {
    return (typeof window !== 'undefined' && {}.toString.call(window) === '[object Window]');
  }

  /**
   * Returns the string value from some encoding character set.
   */
  public static encodingName(encoding: string | CharacterSetECI): string {
    return typeof encoding === 'string'
      ? encoding
      : encoding.getName();
  }

  /**
   * Returns character set from some encoding character set.
   */
  public static encodingCharacterSet(encoding: string | CharacterSetECI): CharacterSetECI {

    if (encoding instanceof CharacterSetECI) {
      return encoding;
    }

    return CharacterSetECI.getCharacterSetECIByName(encoding);
  }

  /**
   * Runs a fallback for the native decoding funcion.
   */
  private static decodeFallback(bytes: Uint8Array, encoding: string | CharacterSetECI): string {

    const characterSet = this.encodingCharacterSet(encoding);

    if (StringEncoding.isDecodeFallbackSupported(characterSet)) {

      let s = '';

      for (let i = 0, length = bytes.length; i < length; i++) {

        let h = bytes[i].toString(16);

        if (h.length < 2) {
          h = '0' + h;
        }

        s += '%' + h;
      }

      return decodeURIComponent(s);
    }

    if (characterSet.equals(CharacterSetECI.UnicodeBigUnmarked)) {
      return String.fromCharCode.apply(null, Array.from(new Uint16Array(bytes.buffer)));
    }

    throw new UnsupportedOperationException(`Encoding ${this.encodingName(encoding)} not supported by fallback.`);
  }

  private static isDecodeFallbackSupported(characterSet: CharacterSetECI) {
    return characterSet.equals(CharacterSetECI.UTF8) ||
      characterSet.equals(CharacterSetECI.ISO8859_1) ||
      characterSet.equals(CharacterSetECI.ASCII);
  }

  /**
   * Runs a fallback for the native encoding funcion.
   *
   * @see https://stackoverflow.com/a/17192845/4367683
   */
  private static encodeFallback(s: string): Uint8Array {

    // unescape(encodeURIComponent(s)) holds one character per UTF-8 byte. (It used to be
    // passed through btoa(), which returned the Base64 text of the bytes instead.)
    const binary = unescape(encodeURIComponent(s));
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return bytes;
  }
}
