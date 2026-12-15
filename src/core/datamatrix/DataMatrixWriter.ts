import BarcodeFormat from '../BarcodeFormat';
import BitMatrix from '../common/BitMatrix';
import Dimension from '../Dimension';
import EncodeHintType from '../EncodeHintType';
import ByteMatrix from '../qrcode/encoder/ByteMatrix';
import UnsupportedOperationException from '../UnsupportedOperationException';
import Writer from '../Writer';
import {
  DefaultPlacement,
  ErrorCorrection,
  HighLevelEncoder,
  SymbolInfo,
} from './encoder';
import { SymbolShapeHint } from './encoder/constants';

export default class DataMatrixWriter implements Writer {
  public encode(
    contents: string,
    format: BarcodeFormat,
    width: number,
    height: number,
    hints: Map<EncodeHintType, unknown> = null
  ): BitMatrix {
    if (contents.trim() === '') {
      throw new Error('Found empty contents');
    }

    if (format !== BarcodeFormat.DATA_MATRIX) {
      throw new Error('Can only encode DATA_MATRIX, but got ' + format);
    }

    if (width < 0 || height < 0) {
      throw new Error(
        'Requested dimensions can\'t be negative: ' + width + 'x' + height
      );
    }

    // Try to get force shape & min / max size
    let shape = SymbolShapeHint.FORCE_NONE;
    let minSize: Dimension = null;
    let maxSize: Dimension = null;
    if (hints != null) {
      const requestedShape = hints.get(
        EncodeHintType.DATA_MATRIX_SHAPE
      ) as SymbolShapeHint;
      if (requestedShape != null) {
        shape = requestedShape;
      }

      const requestedMinSize = hints.get(EncodeHintType.MIN_SIZE) as Dimension;
      if (requestedMinSize != null) {
        minSize = requestedMinSize;
      }

      const requestedMaxSize = hints.get(EncodeHintType.MAX_SIZE) as Dimension;
      if (requestedMaxSize != null) {
        maxSize = requestedMaxSize;
      }
    }

    // 1. step: Data encodation
    if (DataMatrixWriter.isHintTrue(hints, EncodeHintType.DATA_MATRIX_COMPACT)) {
      // Java encodes this with MinimalEncoder (using CHARACTER_SET and GS1_FORMAT), but the
      // port of MinimalEncoder is not finished and fails on every input: for one, ECIEncoderSet
      // asks for the charset 'IBM437', which CharacterSetECI names 'Cp437'. Say so plainly
      // rather than throw FormatException('incorect value').
      throw new UnsupportedOperationException(
        'EncodeHintType.DATA_MATRIX_COMPACT is not supported yet'
      );
    }
    const encoded: string = HighLevelEncoder.encodeHighLevel(
      contents,
      shape,
      minSize,
      maxSize,
      DataMatrixWriter.isHintTrue(hints, EncodeHintType.FORCE_C40)
    );

    const symbolInfo = SymbolInfo.lookup(
      encoded.length,
      shape,
      minSize,
      maxSize,
      true
    );

    // 2. step: ECC generation
    const codewords = ErrorCorrection.encodeECC200(encoded, symbolInfo);

    // 3. step: Module placement in Matrix
    const placement = new DefaultPlacement(
      codewords,
      symbolInfo.getSymbolDataWidth(),
      symbolInfo.getSymbolDataHeight()
    );
    placement.place();

    // 4. step: low-level encoding
    return this.encodeLowLevel(placement, symbolInfo, width, height);
  }

  /**
   * Reads a boolean hint the way Java's Boolean.parseBoolean(value.toString()) does: true only
   * for true or the text "true" in any case. (Boolean(value.toString()) is true for "false".)
   */
  private static isHintTrue(hints: Map<EncodeHintType, unknown>, hint: EncodeHintType): boolean {
    return hints != null && hints.has(hint) && String(hints.get(hint)).toLowerCase() === 'true';
  }

  /**
   * Encode the given symbol info to a bit matrix.
   *
   * @param placement  The DataMatrix placement.
   * @param symbolInfo The symbol info to encode.
   * @return The bit matrix generated.
   */
  private encodeLowLevel(
    placement: DefaultPlacement,
    symbolInfo: SymbolInfo,
    width: number,
    height: number
  ): BitMatrix {
    const symbolWidth = symbolInfo.getSymbolDataWidth();
    const symbolHeight = symbolInfo.getSymbolDataHeight();

    const matrix = new ByteMatrix(
      symbolInfo.getSymbolWidth(),
      symbolInfo.getSymbolHeight()
    );

    let matrixY = 0;

    for (let y = 0; y < symbolHeight; y++) {
      // Fill the top edge with alternate 0 / 1
      let matrixX;
      if (y % symbolInfo.matrixHeight === 0) {
        matrixX = 0;
        for (let x = 0; x < symbolInfo.getSymbolWidth(); x++) {
          matrix.setBoolean(matrixX, matrixY, x % 2 === 0);
          matrixX++;
        }
        matrixY++;
      }
      matrixX = 0;
      for (let x = 0; x < symbolWidth; x++) {
        // Fill the right edge with full 1
        if (x % symbolInfo.matrixWidth === 0) {
          matrix.setBoolean(matrixX, matrixY, true);
          matrixX++;
        }
        matrix.setBoolean(matrixX, matrixY, placement.getBit(x, y));
        matrixX++;
        // Fill the right edge with alternate 0 / 1
        if (x % symbolInfo.matrixWidth === symbolInfo.matrixWidth - 1) {
          matrix.setBoolean(matrixX, matrixY, y % 2 === 0);
          matrixX++;
        }
      }
      matrixY++;
      // Fill the bottom edge with full 1
      if (y % symbolInfo.matrixHeight === symbolInfo.matrixHeight - 1) {
        matrixX = 0;
        for (let x = 0; x < symbolInfo.getSymbolWidth(); x++) {
          matrix.setBoolean(matrixX, matrixY, true);
          matrixX++;
        }
        matrixY++;
      }
    }

    return this.convertByteMatrixToBitMatrix(matrix, width, height);
  }

  /**
   * Convert the ByteMatrix to BitMatrix.
   *
   * @param reqHeight The requested height of the image (in pixels) with the Datamatrix code
   * @param reqWidth The requested width of the image (in pixels) with the Datamatrix code
   * @param matrix The input matrix.
   * @return The output matrix.
   */
  private convertByteMatrixToBitMatrix(
    matrix: ByteMatrix,
    reqWidth: number,
    reqHeight: number
  ): BitMatrix {
    const matrixWidth = matrix.getWidth();
    const matrixHeight = matrix.getHeight();
    const outputWidth = Math.max(reqWidth, matrixWidth);
    const outputHeight = Math.max(reqHeight, matrixHeight);

    const multiple = Math.min(
      outputWidth / matrixWidth,
      outputHeight / matrixHeight
    );

    let leftPadding = (outputWidth - matrixWidth * multiple) / 2;
    let topPadding = (outputHeight - matrixHeight * multiple) / 2;

    let output: BitMatrix;

    // remove padding if requested width and height are too small
    if (reqHeight < matrixHeight || reqWidth < matrixWidth) {
      leftPadding = 0;
      topPadding = 0;
      output = new BitMatrix(matrixWidth, matrixHeight);
    } else {
      output = new BitMatrix(reqWidth, reqHeight);
    }

    output.clear();
    for (
      let inputY = 0, outputY = topPadding;
      inputY < matrixHeight;
      inputY++, outputY += multiple
    ) {
      // Write the contents of this row of the bytematrix
      for (
        let inputX = 0, outputX = leftPadding;
        inputX < matrixWidth;
        inputX++, outputX += multiple
      ) {
        if (matrix.get(inputX, inputY) === 1) {
          output.setRegion(outputX, outputY, multiple, multiple);
        }
      }
    }

    return output;
  }
}
