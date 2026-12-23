import { Link, Navigate, useParams } from 'react-router';
import { RequestError, useItem } from '../api.js';
import { CodeBadge } from '../components/CodeBadge.js';
import { BuiltByMe, itemPath, PriceOrAffiliate, VisitLink } from '../components/ItemCard.js';
import { H1, Page } from '../components/Page.js';
import { Prose } from '../components/Prose.js';
import { Snippet } from '../components/Snippet.js';
import { Failed, Loading } from '../components/States.js';
import { StoreNotes } from '../components/StoreNotes.js';
import { NotFound } from './NotFound.js';

/** S3: summary, why, photo, snippet, price label and link. Parts that are empty are left out. */
export function StoreItem() {
  const { category = '', slug = '' } = useParams();
  const query = useItem(slug);
  const item = query.data;

  if (query.isError && query.error instanceof RequestError && query.error.status === 404) return <NotFound />;
  if (item && item.category.slug !== category) return <Navigate to={itemPath(item)} replace />; // it moved

  return (
    <Page title={item?.name ?? 'Store'}>
      <section className="band">
        <div className="max-w-prose!">
          {!item ? (
            <>
              <H1>Store</H1>
              <div className="mt-4">
                {query.isError ? (
                  <Failed retry={() => void query.refetch()}>Couldn't load this item.</Failed>
                ) : (
                  <Loading>Loading the item</Loading>
                )}
              </div>
            </>
          ) : (
            <>
              <p>
                <Link
                  to={`/store/${item.category.slug}`}
                  className="inline-flex min-h-11 items-center gap-2.5 font-semibold text-ink no-underline hover:underline"
                >
                  <CodeBadge code={item.category.code} colour={item.category.colour} />
                  {item.category.name}
                </Link>
              </p>
              {item.relation === 'built' && (
                <p className="mt-3">
                  <BuiltByMe />
                </p>
              )}
              <H1 className="mt-3">{item.name}</H1>
              <p className="mt-3 text-[19px]">{item.summary}</p>
              {item.image && (
                <img
                  src={item.image.url}
                  alt={item.image.alt}
                  width={item.image.width}
                  height={item.image.height}
                  className="mt-6 aspect-video w-full rounded-md object-cover"
                />
              )}
              <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <VisitLink item={item} className="btn btn-fill" />
                <PriceOrAffiliate item={item} />
              </p>
              {item.snippet && (
                <div className="mt-6">
                  <Snippet code={item.snippet} label={`the command for ${item.name}`} />
                </div>
              )}
              {item.whyHtml && (
                <section className="mt-10" aria-labelledby="why">
                  <h2 id="why">{item.relation === 'built' ? 'Why I built it' : 'Why I recommend it'}</h2>
                  <Prose html={item.whyHtml} className="mt-4" />
                </section>
              )}
            </>
          )}
          <StoreNotes />
        </div>
      </section>
    </Page>
  );
}
