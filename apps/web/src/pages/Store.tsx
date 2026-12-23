import type { CategoryView, ItemView } from '@portfolio/shared';
import { NavLink, useParams } from 'react-router';
import { useCategories, useItems } from '../api.js';
import { CodeBadge } from '../components/CodeBadge.js';
import { ItemCard } from '../components/ItemCard.js';
import { H1, Page } from '../components/Page.js';
import { Empty, Failed, Loading } from '../components/States.js';
import { StoreNotes } from '../components/StoreNotes.js';
import { NotFound } from './NotFound.js';

const INTRO = 'Gadgets, MCP servers, AI skills and SaaS tools I use and recommend, plus a few I built.';

const filterLink =
  'flex min-h-11 items-center gap-[9px] rounded border-2 border-line bg-paper pr-3.5 pl-1.5 font-semibold whitespace-nowrap text-ink no-underline aria-[current=page]:border-ink';

const Cards = ({ items }: { items: ItemView[] }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-5">
    {items.map((item) => (
      <ItemCard key={item.slug} item={item} />
    ))}
  </ul>
);

/** S1 and S2: /store groups every category; /store/:category shows one. The filter buttons are links. */
export function Store() {
  const { category: slug } = useParams();
  const categories = useCategories();
  const items = useItems();
  const current = slug ? categories.data?.find((c) => c.slug === slug) : undefined;
  if (slug && categories.isSuccess && !current) return <NotFound />;

  return (
    <Page title={current?.name ?? 'Store'}>
      <section className="band">
        <div>
          <H1>{current?.name ?? 'Store'}</H1>
          <p className="mt-3">{current?.description ?? INTRO}</p>
          <div className="mt-6">
            {categories.isPending || items.isPending ? (
              <Loading>Loading the store</Loading>
            ) : categories.isError || items.isError ? (
              <Failed
                retry={() => {
                  void categories.refetch();
                  void items.refetch();
                }}
              >
                Couldn't load the store.
              </Failed>
            ) : !items.data.length ? (
              <Empty>Nothing here yet. The tools and gadgets I recommend will appear here.</Empty>
            ) : (
              <StoreBody categories={categories.data} items={items.data} current={current} />
            )}
          </div>
          <StoreNotes />
        </div>
      </section>
    </Page>
  );
}

function StoreBody({
  categories,
  items,
  current,
}: {
  categories: CategoryView[];
  items: ItemView[];
  current?: CategoryView;
}) {
  return (
    <>
      <nav aria-label="Categories" className="-mx-[3px] mb-6 flex gap-2 overflow-x-auto p-[3px]">
        <NavLink to="/store" end className={`${filterLink} pl-3.5`}>
          All
        </NavLink>
        {categories.map((c) => (
          <NavLink key={c.slug} to={`/store/${c.slug}`} className={filterLink}>
            <CodeBadge code={c.code} colour={c.colour} />
            {c.name}
          </NavLink>
        ))}
      </nav>
      {current ? (
        <Cards items={items.filter((i) => i.category.slug === current.slug)} />
      ) : (
        categories.map((c) => (
          <section key={c.slug} aria-labelledby={`group-${c.slug}`} className="mt-8 first-of-type:mt-0">
            <h2 id={`group-${c.slug}`} className="mb-4 flex items-center gap-3">
              <CodeBadge code={c.code} colour={c.colour} />
              {c.name}
            </h2>
            <Cards items={items.filter((i) => i.category.slug === c.slug)} />
          </section>
        ))
      )}
    </>
  );
}
