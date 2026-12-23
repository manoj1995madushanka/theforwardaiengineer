import type { PostSummary } from '@portfolio/shared';
import { Link } from 'react-router';
import { host } from './ItemCard.js';

/** B2: a post written elsewhere opens that site in a new tab. */
export function PostLink({ post }: { post: PostSummary }) {
  const className = 'text-ink no-underline hover:underline';
  if (!post.externalUrl)
    return (
      <Link to={`/blog/${post.slug}`} className={className}>
        {post.title}
      </Link>
    );
  return (
    <a href={post.externalUrl} target="_blank" rel="noopener" className={className}>
      {post.title}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** "8 min read", or "On medium.com" for a post written elsewhere (B2). */
export const readingNote = ({ externalUrl, readingMinutes }: PostSummary) =>
  externalUrl ? `On ${host(externalUrl)}` : `${readingMinutes ?? 1} min read`;

/** B1: "2 March 2026. 8 min read. Tags: react". The date is the one in Colombo, whatever the visitor's time zone. */
export function PostMeta({ post, className }: { post: PostSummary; className?: string }) {
  const date = new Date(post.publishedAt).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'Asia/Colombo' });
  return (
    <p className={`text-[15px] text-muted ${className ?? ''}`}>
      <time dateTime={post.publishedAt}>{date}</time>. {readingNote(post)}
      {post.tags.length > 0 && `. Tags: ${post.tags.join(', ')}`}
    </p>
  );
}
