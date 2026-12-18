/*
 * Copyright 2022 ZXing authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import CharacterSetECI from './CharacterSetECI';
import ByteArrayOutputStream from '../util/ByteArrayOutputStream';
import StringEncoding from '../util/StringEncoding';

/**
 * Converts a sequence of bytes and ECIs into a string.
 */
export default class ECIStringBuilder {
  private result = '';
  private readonly currentBytes = new ByteArrayOutputStream();
  private encoding = CharacterSetECI.ISO8859_1;

  public append(value: string | number): void {
    if (typeof value === 'number') {
      this.currentBytes.write(value & 0xff);
      return;
    }
    for (let i = 0; i < value.length; i++) {
      this.currentBytes.write(value.charCodeAt(i) & 0xff);
    }
  }

  public appendBytes(bytes: Uint8Array): void {
    this.currentBytes.writeBytesOffset(bytes, 0, bytes.length);
  }

  public appendECI(value: number): void {
    this.encodeCurrentBytesIfAny();
    this.encoding = CharacterSetECI.getCharacterSetECIByValue(value);
  }

  public appendCharacters(value: string): void {
    this.encodeCurrentBytesIfAny();
    this.result += value;
  }

  public length(): number {
    this.encodeCurrentBytesIfAny();
    return this.result.length;
  }

  public toString(): string {
    this.encodeCurrentBytesIfAny();
    return this.result;
  }

  private encodeCurrentBytesIfAny(): void {
    if (this.currentBytes.size() === 0) {
      return;
    }
    const bytes = this.currentBytes.toByteArray();
    if (this.encoding.equals(CharacterSetECI.ISO8859_1)) {
      this.result += String.fromCharCode(...bytes);
    } else {
      this.result += StringEncoding.decode(bytes, this.encoding);
    }
    this.currentBytes.reset();
  }
}
