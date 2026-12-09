import { onMessage } from '@/src/core/messaging/protocol';

onMessage('pingOffscreen', () => {
  return { ok: true, ts: Date.now() };
});

onMessage('stitchCaptureOffscreen', async ({ data }) => {
  try {
    const decoded = await Promise.all(
      data.slices.map(async (slice) => {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Failed to decode capture slice'));
          el.src = slice.dataUrl;
        });
        return { slice, img };
      }),
    );

    const first = decoded[0];
    const scaleY = first
      ? first.img.naturalHeight / Math.max(1, first.slice.viewportHeight)
      : data.dpr;

    const canvas = document.createElement('canvas');
    canvas.width = first ? first.img.naturalWidth : Math.max(1, Math.round(data.width * data.dpr));
    canvas.height = Math.max(1, Math.round(data.height * scaleY));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, error: 'Canvas 2D context unavailable' };

    for (const { slice, img } of decoded) {
      ctx.drawImage(img, 0, Math.round(slice.y * scaleY));
    }

    return { ok: true, dataUrl: canvas.toDataURL('image/png') };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});
