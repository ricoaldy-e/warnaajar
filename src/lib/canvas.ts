const AI_MAX_IMAGE_BYTES = 1_572_864; // 1,5 MiB, sama dengan MAX_AI_IMAGE_BYTES di server.

export function drawImageDataToCanvas(
  canvas: HTMLCanvasElement,
  image: ImageData,
): void {
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(image, 0, 0);
}

function imageDataToBlob(
  image: ImageData,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    drawImageDataToCanvas(canvas, image);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengonversi gambar ke Blob.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Menyiapkan salinan gambar untuk dikirim ke AI agar berada di bawah batas 1.5 MiB
 * dengan tetap menjaga keterbacaan legenda dan pola.
 */
export async function prepareAiImageBlob(
  image: ImageData,
  maxBytes = AI_MAX_IMAGE_BYTES,
): Promise<Blob> {
  const pngBlob = await imageDataToBlob(image, 'image/png');
  if (pngBlob.size <= maxBytes) return pngBlob;

  // Perkecil bertahap jika PNG melebihi batas AI.
  let scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  for (let attempt = 0; attempt < 4; attempt++) {
    const targetW = Math.max(1, Math.round(image.width * scale));
    const targetH = Math.max(1, Math.round(image.height * scale));
    const srcCanvas = document.createElement('canvas');
    drawImageDataToCanvas(srcCanvas, image);

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = targetW;
    dstCanvas.height = targetH;
    const ctx = dstCanvas.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);

    const resizedPng = await new Promise<Blob | null>((resolve) =>
      dstCanvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (resizedPng && resizedPng.size <= maxBytes) {
      return resizedPng;
    }

    const resizedJpeg = await new Promise<Blob | null>((resolve) =>
      dstCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88),
    );
    if (resizedJpeg && resizedJpeg.size <= maxBytes) {
      return resizedJpeg;
    }

    scale *= 0.75;
  }

  throw new Error('Salinan gambar masih melebihi batas 1,5 MiB. Perkecil gambar lalu coba lagi.');
}
