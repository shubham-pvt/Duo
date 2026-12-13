export async function compressImageToDataUrl(
  file: Blob,
  maxDimension = 960,
  maxDataUrlChars = 220000
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const attempts = [
      { dim: maxDimension, quality: 0.78 },
      { dim: Math.min(maxDimension, 780), quality: 0.64 },
      { dim: Math.min(maxDimension, 600), quality: 0.5 },
      { dim: Math.min(maxDimension, 480), quality: 0.4 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.dim / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round((img.width || 1) * scale));
      const height = Math.max(1, Math.round((img.height || 1) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= maxDataUrlChars) {
        return dataUrl;
      }
    }

    throw new Error('Image is too large even after compression. Please pick a smaller screenshot.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
