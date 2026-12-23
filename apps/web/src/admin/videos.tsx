import { videoInput } from '@portfolio/shared';
import { ContentAdmin, type Kind } from './ContentAdmin.js';
import { publishedAt, status } from './fields.js';

const videos: Kind = {
  path: 'videos',
  title: 'Videos',
  singular: 'video',
  schema: videoInput,
  label: (v) => String(v.title),
  blank: { youtubeId: '', title: '', note: null, tags: [], status: 'draft', publishedAt: null },
  fields: [
    {
      kind: 'youtube',
      name: 'youtubeId',
      label: 'YouTube link',
      fills: 'title',
      hint: 'Paste it, and the title and thumbnail fill in.',
    },
    { kind: 'text', name: 'title', label: 'Title' },
    {
      kind: 'textarea',
      name: 'note',
      label: 'Note',
      optional: true,
      hint: 'One or two sentences, shown with the video.',
    },
    { kind: 'tags', name: 'tags', label: 'Tags', hint: 'Up to 6, separated by commas.' },
    status,
    publishedAt,
  ],
};

export const VideosAdmin = () => <ContentAdmin kind={videos} />;
