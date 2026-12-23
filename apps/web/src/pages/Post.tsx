import { Link, useParams } from 'react-router';
import { RequestError, usePost } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { PostMeta } from '../components/PostLink.js';
import { Prose } from '../components/Prose.js';
import { Failed, Loading } from '../components/States.js';
import { NotFound } from './NotFound.js';

/** B3: a post written here, in a column that is comfortable to read. */
export function Post() {
  const { slug = '' } = useParams();
  const query = usePost(slug);
  const post = query.data;

  if (query.isError && query.error instanceof RequestError && query.error.status === 404) return <NotFound />;

  return (
    <Page title={post?.title ?? 'Blog'}>
      <section className="band">
        {!post ? (
          <div className="max-w-prose!">
            <H1>Blog</H1>
            <div className="mt-4">
              {query.isError ? (
                <Failed retry={() => void query.refetch()}>Couldn't load this post.</Failed>
              ) : (
                <Loading>Loading the post</Loading>
              )}
            </div>
          </div>
        ) : (
          <article className="max-w-prose!">
            <p>
              <Link to="/blog" className="inline-flex min-h-11 items-center font-semibold">
                All posts
              </Link>
            </p>
            <H1 className="mt-3">{post.title}</H1>
            <PostMeta post={post} className="mt-3" />
            {post.image && (
              <img
                src={post.image.url}
                alt={post.image.alt}
                width={post.image.width}
                height={post.image.height}
                className="mt-8 h-auto w-full rounded-md"
              />
            )}
            <Prose html={post.bodyHtml} className="mt-8" />
          </article>
        )}
      </section>
    </Page>
  );
}
