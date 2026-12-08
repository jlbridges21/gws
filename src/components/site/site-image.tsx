import Image from 'next/image';
import type { ImageRef } from '@/content/schema';

type Props = {
  image: ImageRef;
  /** Fill the (positioned) parent instead of using intrinsic size. */
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
  alt?: string;
  style?: React.CSSProperties;
};

/** next/image for bundled and uploaded images; remote images without known hosts are served unoptimized. */
export function SiteImage({ image, fill, sizes, priority, className, alt, style }: Props) {
  const local = image.src.startsWith('/');
  const altText = alt ?? image.alt ?? '';
  const common = { src: image.src, className, priority, sizes, style, unoptimized: !local } as const;
  if (fill || !image.width || !image.height) {
    return <Image {...common} alt={altText} fill sizes={sizes ?? '100vw'} />;
  }
  return <Image {...common} alt={altText} width={image.width} height={image.height} sizes={sizes ?? `(max-width: 767px) 100vw, ${Math.min(image.width, 1170)}px`} />;
}
