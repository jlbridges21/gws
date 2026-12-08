import 'server-only';
import sharp from 'sharp';

export const MEDIA_MAX_BYTES = 15 * 1024 * 1024;

export type SniffedMedia = { mime: string; ext: string; kind: 'image' | 'svg' | 'video' };

/** Identify uploads by content, never by extension. */
export function sniffMedia(buf: Uint8Array): SniffedMedia | null {
  const s = (a: number, b: number) => String.fromCharCode(...buf.slice(a, b));
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg', kind: 'image' };
  if (buf[0] === 0x89 && s(1, 4) === 'PNG') return { mime: 'image/png', ext: 'png', kind: 'image' };
  if (s(0, 4) === 'GIF8') return { mime: 'image/gif', ext: 'gif', kind: 'image' };
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp', kind: 'image' };
  if (s(4, 8) === 'ftyp' && /avif|avis/.test(s(8, 12))) return { mime: 'image/avif', ext: 'avif', kind: 'image' };
  if (s(4, 8) === 'ftyp' && /isom|mp4|M4V|avc1|iso2|mp41|mp42/.test(s(8, 12))) return { mime: 'video/mp4', ext: 'mp4', kind: 'video' };
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return { mime: 'video/webm', ext: 'webm', kind: 'video' };
  const head = new TextDecoder().decode(buf.slice(0, 1024)).trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return { mime: 'image/svg+xml', ext: 'svg', kind: 'svg' };
  return null;
}

/**
 * SVGs can carry scripts. Only accept "plain" vector images: no scripts, event handlers,
 * foreignObject, javascript:/data: URLs, or external references.
 */
export function isSafeSvg(text: string) {
  const t = text.toLowerCase();
  if (/<script|<foreignobject|<iframe|<embed|<object|<!entity|<!doctype/.test(t)) return false;
  if (/\son[a-z]+\s*=/.test(t)) return false;
  if (/javascript:|data:text\/html/.test(t)) return false;
  if (/(href|src)\s*=\s*["'](?!#)/.test(t)) return false; // only internal #fragment references
  if (/@import|url\(\s*["']?(?!#)/.test(t)) return false;
  return true;
}

/** Downscale very large photos and re-encode for the web; keeps small images untouched. */
export async function optimizeImage(buf: Uint8Array, m: SniffedMedia): Promise<{ data: Uint8Array; mime: string; ext: string; width?: number; height?: number }> {
  if (m.kind !== 'image' || m.mime === 'image/gif') {
    if (m.kind === 'image') {
      const meta = await sharp(buf, { animated: true }).metadata();
      return { data: buf, mime: m.mime, ext: m.ext, width: meta.width, height: meta.pageHeight ?? meta.height };
    }
    return { data: buf, mime: m.mime, ext: m.ext };
  }
  const img = sharp(buf, { failOn: 'error' }).rotate(); // honor EXIF orientation, strip metadata
  const meta = await img.metadata();
  const tooBig = (meta.width ?? 0) > 2560 || buf.byteLength > 2.5 * 1024 * 1024;
  if (!tooBig) return { data: buf, mime: m.mime, ext: m.ext, width: meta.width, height: meta.height };
  const out = await img.resize({ width: 2560, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(out.data), mime: 'image/webp', ext: 'webp', width: out.info.width, height: out.info.height };
}

export const slugifyFilename = (name: string) =>
  name.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
