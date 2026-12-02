import * as assert from 'assert';
import { BarcodeFormat, QRCodeWriter } from '@zxing/library';
import FinderPatternFinder from '../../../../core/qrcode/detector/FinderPatternFinder';

describe('FinderPatternFinder', () => {
    it('ignores a finder-like pattern in the payload', () => {
        // Version 1, seven pixels per module and a four-module quiet zone.
        const imageSize = 203;
        const firstCenter = 52.5;
        const lastCenter = imageSize - firstCenter;
        const matrix = new QRCodeWriter().encode('ffffffffffffff', BarcodeFormat.QR_CODE, imageSize, imageSize, null);
        const finder = new FinderPatternFinder(matrix, null);
        const info = finder.find(null);
        const centers = [info.getTopLeft(), info.getTopRight(), info.getBottomLeft()];

        assert.deepStrictEqual(centers.map(p => [p.getX(), p.getY()]), [
            [firstCenter, firstCenter], [lastCenter, firstCenter], [firstCenter, lastCenter],
        ]);
    });
});
