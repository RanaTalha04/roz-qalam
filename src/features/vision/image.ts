/** Aim for about 300 KB per photo, so the free storage lasts a long time. */
export const TARGET_BYTES = 300 * 1024;
/** Free Supabase storage (see SETUP.md for the current limit). */
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
export const WARN_AT = 0.8;

/** The steps tried, biggest first: [longest side in px, JPEG quality]. Plain data, easy to test. */
export const SHRINK_STEPS: [number, number][] = [
  [1600, 0.82],
  [1600, 0.7],
  [1280, 0.72],
  [1280, 0.6],
  [1024, 0.6],
  [800, 0.6],
  [640, 0.55],
];

export function fitSize(w: number, h: number, maxSide: number): { w: number; h: number } {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Shrink a photo in the browser to about 300 KB (JPEG). */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    let last: Blob | null = null;
    for (const [side, quality] of SHRINK_STEPS) {
      const { w, h } = fitSize(bitmap.width, bitmap.height, side);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      last = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
      if (last && last.size <= TARGET_BYTES) return last;
    }
    if (!last) throw new Error('Could not read this photo.');
    return last;
  } finally {
    bitmap.close();
  }
}

export function usage(bytes: number) {
  const ratio = bytes / STORAGE_LIMIT_BYTES;
  return { bytes, ratio, warn: ratio >= WARN_AT, full: ratio >= 1 };
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}
