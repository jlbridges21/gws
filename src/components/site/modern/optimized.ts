import { getImageProps } from 'next/image';

/**
 * Responsive src/srcSet for plain <img> elements (before/after layers, masonry wall) so phones
 * download a resized AVIF/WebP instead of the full 1400px JPEG. Remote images pass through.
 */
export function optimizedImg(src: string, opts: { width?: number; height?: number; sizes: string }): { src: string; srcSet?: string; sizes?: string } {
  if (!src.startsWith('/')) return { src };
  const { props } = getImageProps({ src, alt: '', width: opts.width ?? 1400, height: opts.height ?? 1000, sizes: opts.sizes });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}
