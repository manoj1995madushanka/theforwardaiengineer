import type { ImageView } from '@portfolio/shared';

/** The server also keeps a copy this wide of every wider image, at <url>/small (apps/api/src/media). */
const SMALL = 800;

/** One of Manoj's photos. `sizes` says how wide it is shown, so a phone downloads the small copy (G6). */
export function Photo({
  image,
  sizes,
  lazy,
  className,
}: {
  image: ImageView;
  sizes: string;
  lazy?: boolean;
  className: string;
}) {
  return (
    <img
      sizes={sizes}
      srcSet={image.width > SMALL ? `${image.url}/small ${SMALL}w, ${image.url} ${image.width}w` : undefined}
      src={image.url}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading={lazy ? 'lazy' : undefined}
      className={className}
    />
  );
}

/** For a photo in the 720 px reading column. */
export const COLUMN = '(width >= 800px) 720px, 90vw';
