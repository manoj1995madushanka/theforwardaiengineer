import type { ItemView } from '@portfolio/shared';
import { Link } from 'react-router';
import { Photo } from './Photo.js';
import { Snippet } from './Snippet.js';

export const itemPath = (item: ItemView) => `/store/${item.category.slug}/${item.slug}`;
export const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/** S6, S7: straight to the shop, never through this site. Affiliate links are marked sponsored. */
export function VisitLink({ item, className }: { item: ItemView; className?: string }) {
  return (
    <a href={item.url} target="_blank" rel={item.isAffiliate ? 'sponsored noopener' : 'noopener'} className={className}>
      Visit {host(item.url)}
      <span className="sr-only"> for {item.name} (opens in a new tab)</span>
    </a>
  );
}

/** "affiliate" beside an affiliate link (S6), otherwise the price label, if any. */
export function PriceOrAffiliate({ item }: { item: ItemView }) {
  const text = item.isAffiliate ? 'affiliate' : item.priceLabel;
  return text ? <span className="text-[15px] font-normal text-muted">{text}</span> : null;
}

export const BuiltByMe = () => (
  <span className="rounded-[3px] bg-sign px-2 py-px font-semibold text-on-sign">Built by me</span>
);

/**
 * A store card (specs/4-design.md, "Store card"). On Home its link goes to the item's page, never to the shop, so the
 * store's disclosures always appear beside affiliate links. Home's store band is `wash`, so the card there is `paper`.
 */
export function ItemCard({ item, onHome = false }: { item: ItemView; onHome?: boolean }) {
  return (
    <li className={`flex flex-col overflow-hidden rounded-md ${onHome ? 'bg-paper' : 'bg-wash'}`}>
      {item.image && (
        <Photo
          image={item.image}
          sizes="(width >= 1112px) 390px, (width >= 734px) 45vw, 90vw" // three, two or one in a row
          lazy
          className="aspect-video w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
        {item.relation === 'built' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] text-muted">
            <BuiltByMe />
          </div>
        )}
        <h3>
          <Link to={itemPath(item)} className="text-ink no-underline hover:underline">
            {item.name}
          </Link>
        </h3>
        <p>{item.summary}</p>
        {item.snippet && <Snippet code={item.snippet} label={`the command for ${item.name}`} />}
        <div className="mt-auto flex items-center justify-between gap-3 pt-2 font-semibold">
          {onHome ? (
            <Link to={itemPath(item)}>
              Details<span className="sr-only"> about {item.name}</span>
            </Link>
          ) : (
            <VisitLink item={item} />
          )}
          <PriceOrAffiliate item={item} />
        </div>
      </div>
    </li>
  );
}
