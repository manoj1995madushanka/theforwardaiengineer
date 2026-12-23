import { postInput } from '@portfolio/shared';
import { ContentAdmin, type Kind } from './ContentAdmin.js';
import { publishedAt, status } from './fields.js';

const posts: Kind = {
  path: 'posts',
  title: 'Posts',
  singular: 'post',
  schema: postInput,
  label: (p) => String(p.title),
  blank: {
    slug: '',
    title: '',
    summary: '',
    body: null,
    externalUrl: null,
    imageId: null,
    tags: [],
    status: 'draft',
    publishedAt: null,
  },
  fields: [
    { kind: 'text', name: 'title', label: 'Title', half: true },
    { kind: 'slug', name: 'slug', label: 'Slug', from: 'title', half: true },
    { kind: 'textarea', name: 'summary', label: 'Summary', hint: 'One or two sentences, shown in the blog list.' },
    {
      kind: 'markdown',
      name: 'body',
      label: 'Body',
      hint: 'Name the language after the opening ``` of a code block, such as ```java, to colour it.',
    },
    {
      kind: 'url',
      name: 'externalUrl',
      label: 'Link to the post',
      optional: true,
      hint: 'Only for a post published elsewhere, such as Medium or LinkedIn. Leave the body empty.',
    },
    { kind: 'tags', name: 'tags', label: 'Tags', hint: 'Up to 6, separated by commas.' },
    { kind: 'image', name: 'imageId', label: 'Photo' },
    status,
    publishedAt,
  ],
};

export const PostsAdmin = () => <ContentAdmin kind={posts} />;
