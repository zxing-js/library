import { BinaryBitmap, BitMatrix, HybridBinarizer, RGBLuminanceSource } from '@zxing/library';

/**
 * Renders a writer's BitMatrix as a black-on-white image with a white border, so a
 * reader can decode it. Used for encode/decode round trips.
 */
export default function bitMatrixToBinaryBitmap(matrix: BitMatrix, border: number = 10): BinaryBitmap {
  const width = matrix.getWidth() + 2 * border;
  const height = matrix.getHeight() + 2 * border;
  const pixels = new Int32Array(width * height).fill(0xFFFFFF);
  for (let y = 0; y < matrix.getHeight(); y++) {
    for (let x = 0; x < matrix.getWidth(); x++) {
      if (matrix.get(x, y)) {
        pixels[(y + border) * width + x + border] = 0x000000;
      }
    }
  }
  return new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height)));
}
