import { GIF } from 'image-size/types/gif';
import { JPG } from 'image-size/types/jpg';
import { PNG } from 'image-size/types/png';
import { SVG } from 'image-size/types/svg';
import { WEBP } from 'image-size/types/webp';
import { View } from 'image-size/types/view';

const formats = new Map([
  ['image/png', PNG], ['image/jpeg', JPG], ['image/webp', WEBP],
  ['image/gif', GIF], ['image/svg+xml', SVG],
]);

// Only the canvas snapshot reaches the preview, SVG export or save request.
// Never insert supplied SVG markup into the document.
export async function rasterizeLogo(file: File): Promise<string> {
  const format = formats.get(file.type);
  if (!format || !file.size || file.size > 2 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPG, WebP, GIF or SVG up to 2 MB.');
  }
  if (file.type === 'image/svg+xml') {
    const source = await file.text();
    if (/<!DOCTYPE|<script\b|<foreignObject\b|\son\w+\s*=|\bhref\s*=\s*["'](?!#)/i.test(source)) {
      throw new Error('Use a self-contained SVG without scripts or embedded files.');
    }
  }

  let url: string | undefined;
  try {
    // Bound the declared pixel count before requesting a full decode.
    const header = new View(await file.arrayBuffer());
    if (!format.validate(header)) throw new Error();
    const { width, height } = format.calculate(header);
    if (!width || !height || width > 4096 || height > 4096) throw new Error();
    url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h || w > 4096 || h > 4096) throw new Error();
    const canvas = document.createElement('canvas');
    // Match the centered square crop used in both renderers.
    const side = Math.min(w, h);
    canvas.width = canvas.height = Math.min(side, 512);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    ctx.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    throw new Error('Choose a readable image up to 4096 × 4096 pixels.');
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
