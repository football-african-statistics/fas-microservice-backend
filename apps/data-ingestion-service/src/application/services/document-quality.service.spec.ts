import { DocumentQualityService } from './document-quality.service';

describe('DocumentQualityService', () => {
  it('analyzes images with the callable sharp export', async () => {
    // Use runtime require here: the production regression was a CommonJS
    // default-import interop issue, not a compile-time API issue.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sharp = require('sharp') as any;
    const image = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .jpeg()
      .toBuffer();
    const service = new DocumentQualityService();

    const result = await service.validatePreUpload(image, 'image/jpeg');

    expect(result.issues.join(';')).not.toContain('Cannot analyze image');
    expect(result.issues.join(';')).not.toContain('sharp_1.default is not a function');
  });
});
