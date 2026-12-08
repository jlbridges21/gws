import type { ImageRef } from '../schema';
import dims from './asset-dims.json';

type Dim = { width: number; height: number; mediaId?: string };
const DIMS = dims as Record<string, Dim>;

/** Image reference to a bundled asset under /public/site-assets, with intrinsic dimensions. */
export function img(src: string, alt = ''): ImageRef {
  const d = DIMS[src];
  if (!d) throw new Error(`Unknown bundled asset: ${src}`);
  return { src, alt, width: d.width, height: d.height, ...(d.mediaId ? { mediaId: d.mediaId } : {}) };
}

/** Look up a bundled asset by its original GoHighLevel media id. */
export function byMedia(mediaId: string, alt = ''): ImageRef {
  const entry = Object.entries(DIMS).find(([, d]) => d.mediaId === mediaId);
  if (!entry) throw new Error(`Unknown media id: ${mediaId}`);
  return img(entry[0], alt);
}
