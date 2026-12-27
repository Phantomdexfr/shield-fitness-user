// Phase 193: the QR in a picture, read on the phone with jsqr (loaded only when needed). Nothing is uploaded.

/** The text of the QR in these RGBA pixels, or null. */
export async function decodeQr(data: Uint8ClampedArray, width: number, height: number): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');
  return jsQR(data, width, height)?.data || null;
}

/** Longest sides tried in turn: a dense code needs pixels, a large blurry photo often reads better smaller. */
const SIDES = [1600, 1000, 600];

/** The text of the QR in a picture file, or null when there is none or the file is not a picture. */
export async function readQrPicture(file: Blob): Promise<string | null> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    for (const side of SIDES) {
      const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      ctx.fillStyle = 'white'; // a see-through picture would otherwise read as black on black
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const text = await decodeQr(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (text) return text;
    }
    return null;
  } finally {
    bmp.close();
  }
}
