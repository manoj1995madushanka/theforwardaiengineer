import { usePosts } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { PostLink, PostMeta } from '../components/PostLink.js';
import { Empty, Failed, Loading } from '../components/States.js';

/** B1: every published post, newest first. */
export function Blog() {
  const posts = usePosts();
  return (
    <Page title="Blog">
      <section className="band">
        <div>
          <H1>Blog</H1>
          <p className="mt-3">Posts about building software and moving into AI.</p>
          <div className="mt-6.5">
            {posts.isPending ? (
              <Loading>Loading the blog</Loading>
            ) : posts.isError ? (
              <Failed retry={() => void posts.refetch()}>Couldn't load the blog.</Failed>
            ) : !posts.data.length ? (
              <Empty>Nothing here yet. The posts I write will appear here.</Empty>
            ) : (
              <ul aria-label="Blog" className="max-w-prose">
                {posts.data.map((post) => (
                  <li key={post.slug} className="border-t border-line py-5">
                    <h2 className="text-[22px]">
                      <PostLink post={post} />
                    </h2>
                    <p className="mt-2">{post.summary}</p>
                    <PostMeta post={post} className="mt-2" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </Page>
  );
}
