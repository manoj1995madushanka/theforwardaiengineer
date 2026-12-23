import { projectInput } from '@portfolio/shared';
import { ContentAdmin, type Kind } from './ContentAdmin.js';
import { sortOrder, status } from './fields.js';

const projects: Kind = {
  path: 'projects',
  title: 'Projects',
  singular: 'project',
  schema: projectInput,
  label: (p) => String(p.title),
  blank: {
    slug: '',
    title: '',
    summary: '',
    kind: 'work',
    org: null,
    stack: [],
    body: null,
    repoUrl: null,
    liveUrl: null,
    imageId: null,
    isFeatured: false,
    sortOrder: 100,
    status: 'draft',
  },
  fields: [
    { kind: 'text', name: 'title', label: 'Title', half: true },
    { kind: 'slug', name: 'slug', label: 'Slug', from: 'title', half: true },
    { kind: 'textarea', name: 'summary', label: 'Summary', hint: 'One or two sentences, shown in the project list.' },
    {
      kind: 'select',
      name: 'kind',
      label: 'Kind',
      options: [
        { value: 'work', label: 'Work' },
        { value: 'personal', label: 'Personal' },
      ],
      half: true,
    },
    {
      kind: 'text',
      name: 'org',
      label: 'Organisation',
      optional: true,
      hint: 'Leave empty for personal projects.',
      half: true,
    },
    { kind: 'tags', name: 'stack', label: 'Stack', hint: 'Up to 10 technologies, separated by commas.' },
    {
      kind: 'markdown',
      name: 'body',
      label: 'Body',
      hint: 'The problem, what you did and the result, each under a "## " heading.',
    },
    { kind: 'url', name: 'repoUrl', label: 'Repository link', optional: true, half: true },
    { kind: 'url', name: 'liveUrl', label: 'Live link', optional: true, half: true },
    { kind: 'image', name: 'imageId', label: 'Photo' },
    status,
    sortOrder,
    { kind: 'checkbox', name: 'isFeatured', label: 'Feature on Home' },
  ],
};

export const ProjectsAdmin = () => <ContentAdmin kind={projects} />;
