import { profile, type Section } from '@portfolio/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useItems, usePosts, useProjects, useSite, useVideos } from '../api.js';
import { CareerArrow } from '../components/CareerArrow.js';
import { host, ItemCard } from '../components/ItemCard.js';
import { H1, Page } from '../components/Page.js';
import { ProjectList } from '../components/ProjectList.js';
import { Failed, Loading } from '../components/States.js';

/** H1 to H3. A block is asked for only when its section has something published, so an empty one never appears. */
export function Home() {
  const sections = useSite().data?.sections ?? [];
  const has = (section: Section) => sections.includes(section);
  return (
    <Page>
      <section className="overflow-clip bg-sign px-gutter pt-[clamp(28px,5vw,64px)] pb-[clamp(28px,4vw,52px)] text-on-sign">
        <div className="mx-auto max-w-content">
          <H1 className="max-w-[15em]">{profile.headline}</H1>
          <p className="mt-[18px] max-w-[56ch] text-[18px] wide:text-[19px]">{profile.intro}</p>
          {(has('work') || profile.cv) && (
            <div className="mt-6.5 flex flex-wrap gap-3">
              {has('work') && (
                <Link to="/work" className="btn btn-fill">
                  See my work
                </Link>
              )}
              {profile.cv && (
                <a href={profile.cv} className="btn" download>
                  Download CV
                </a>
              )}
            </div>
          )}
          <CareerArrow />
        </div>
      </section>
      {has('work') && <SelectedWork />}
      {has('store') && <FromTheStore />}
      {(has('blog') || has('videos')) && (
        <section className="band">
          <div className="grid gap-x-12 gap-y-10 wide:grid-cols-2">
            {has('blog') && <LatestPosts />}
            {has('videos') && <LatestVideos />}
          </div>
        </section>
      )}
    </Page>
  );
}

interface Query<T> {
  data: T[] | undefined;
  isPending: boolean;
  isError: boolean;
  refetch: () => unknown;
}

/** Loading or an error in place of a block's content, or null once there is data to show. */
function waiting<T>(query: Query<T>, what: string) {
  if (query.isPending) return <Loading>Loading {what}</Loading>;
  if (query.isError) return <Failed retry={() => void query.refetch()}>Couldn't load {what}.</Failed>;
  return null;
}

function SelectedWork() {
  const projects = useProjects();
  const featured = projects.data?.filter((p) => p.isFeatured).slice(0, 4) ?? [];
  if (projects.isSuccess && !featured.length) return null;
  return (
    <section className="band">
      <div>
        <h2>Selected work</h2>
        <div className="mt-3">{waiting(projects, 'my work') ?? <ProjectList projects={featured} />}</div>
      </div>
    </section>
  );
}

function FromTheStore() {
  const items = useItems();
  const featured = items.data?.filter((i) => i.isFeatured).slice(0, 3) ?? [];
  if (items.isSuccess && !featured.length) return null;
  return (
    <section className="band bg-wash">
      <div>
        <h2 id="from-the-store">From the store</h2>
        <p className="mt-2 text-muted">Things I use and recommend, plus a few I built.</p>
        <div className="mt-5.5">
          {waiting(items, 'the store') ?? (
            <ul
              aria-labelledby="from-the-store"
              className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-5"
            >
              {featured.map((item) => (
                <ItemCard key={item.slug} item={item} onHome />
              ))}
            </ul>
          )}
        </div>
        <p className="mt-5.5">
          <Link to="/store" className="btn">
            Open the store
          </Link>
        </p>
      </div>
    </section>
  );
}

const feedLink = 'text-ink no-underline hover:underline';

/** One entry in the Blog or Videos list. `title` is its link. */
const FeedItem = ({ title, note }: { title: ReactNode; note: string | null }) => (
  <li className="border-t border-line py-3.5">
    <h3 className="text-[20px]">{title}</h3>
    {note && <p className="mt-1 text-[15px] text-muted">{note}</p>}
  </li>
);

/** B2: a post written elsewhere opens that site and shows its name. */
function LatestPosts() {
  const posts = usePosts();
  return (
    <section>
      <h2 id="latest-posts" className="mb-3.5">
        Blog
      </h2>
      {waiting(posts, 'the blog') ?? (
        <ul aria-labelledby="latest-posts">
          {posts.data?.slice(0, 2).map((post) =>
            post.externalUrl ? (
              <FeedItem
                key={post.slug}
                title={
                  <a href={post.externalUrl} target="_blank" rel="noopener" className={feedLink}>
                    {post.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                }
                note={`On ${host(post.externalUrl)}`}
              />
            ) : (
              <FeedItem
                key={post.slug}
                title={
                  <Link to={`/blog/${post.slug}`} className={feedLink}>
                    {post.title}
                  </Link>
                }
                note={post.readingMinutes ? `${post.readingMinutes} min read` : null}
              />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

/** The player is on /videos (V2), so a title leads there. */
function LatestVideos() {
  const videos = useVideos();
  return (
    <section>
      <h2 id="latest-videos" className="mb-3.5">
        Videos
      </h2>
      {waiting(videos, 'the videos') ?? (
        <ul aria-labelledby="latest-videos">
          {videos.data?.slice(0, 2).map((video) => (
            <FeedItem
              key={video.youtubeId}
              title={
                <Link to="/videos" className={feedLink}>
                  {video.title}
                </Link>
              }
              note={video.note}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
