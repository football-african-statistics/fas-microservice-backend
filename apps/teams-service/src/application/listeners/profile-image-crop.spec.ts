import { parseProfileImageCrop } from './profile-image-crop';

/** JPEG mínimo válido (1x1): header SOI + datos + EOI. */
const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const jpegDataUrl = `data:image/jpeg;base64,${JPEG.toString('base64')}`;

describe('parseProfileImageCrop', () => {
  it('acepta un JPEG recortado y devuelve buffer + MIME', () => {
    const result = parseProfileImageCrop(jpegDataUrl);

    expect(result).not.toBeNull();
    expect(result!.contentType).toBe('image/jpeg');
    expect(result!.buffer).toEqual(JPEG);
  });

  it('acepta PNG y WEBP con sus magic bytes', () => {
    expect(
      parseProfileImageCrop(`data:image/png;base64,${PNG.toString('base64')}`)?.contentType,
    ).toBe('image/png');
    expect(
      parseProfileImageCrop(
        `data:image/webp;base64,${Buffer.from('RIFFxxxxWEBP').toString('base64')}`,
      )?.contentType,
    ).toBe('image/webp');
  });

  it('normaliza image/jpg a image/jpeg', () => {
    expect(
      parseProfileImageCrop(`data:image/jpg;base64,${JPEG.toString('base64')}`)?.contentType,
    ).toBe('image/jpeg');
  });

  it('rechaza valores que no son data URLs de imagen', () => {
    expect(parseProfileImageCrop(undefined)).toBeNull();
    expect(parseProfileImageCrop(null)).toBeNull();
    expect(parseProfileImageCrop('')).toBeNull();
    expect(parseProfileImageCrop('https://example.com/photo.jpg')).toBeNull();
    expect(parseProfileImageCrop('data:text/plain;base64,SGVsbG8=')).toBeNull();
    expect(parseProfileImageCrop('data:image/gif;base64,R0lGODlh')).toBeNull();
  });

  it('rechaza base64 inválido', () => {
    expect(parseProfileImageCrop('data:image/jpeg;base64,????')).toBeNull();
  });

  it('rechaza un data URL con magic bytes que no coinciden con el MIME', () => {
    expect(parseProfileImageCrop(`data:image/jpeg;base64,${PNG.toString('base64')}`)).toBeNull();
    expect(parseProfileImageCrop(`data:image/png;base64,${JPEG.toString('base64')}`)).toBeNull();
  });

  it('rechaza imágenes por encima del límite de 4 MB', () => {
    const huge = Buffer.alloc(4 * 1024 * 1024 + 1, 0xff);
    expect(parseProfileImageCrop(`data:image/jpeg;base64,${huge.toString('base64')}`)).toBeNull();
  });
});
