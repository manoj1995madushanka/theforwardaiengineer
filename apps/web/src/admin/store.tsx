import { categoryInput, itemInput } from '@portfolio/shared';
import { useQuery } from '@tanstack/react-query';
import { get } from '../api.js';
import { ContentAdmin, type Kind, type Stored } from './ContentAdmin.js';
import type { Field } from './fields.js';

const status: Field = {
  kind: 'select',
  name: 'status',
  label: 'Status',
  options: [
    { value: 'draft', label: 'Draft' },
    { value: 'published', label: 'Published' },
  ],
  half: true,
};
const sortOrder: Field = {
  kind: 'number',
  name: 'sortOrder',
  label: 'Sort order',
  hint: 'Lower comes first.',
  half: true,
};

const colours = ['blue', 'red', 'green', 'purple', 'brown', 'ink'];

export const categories: Kind = {
  path: 'categories',
  title: 'Categories',
  singular: 'category',
  schema: categoryInput,
  label: (c) => `${String(c.code)} ${String(c.name)}`,
  blank: { slug: '', name: '', code: '', colour: 'blue', description: '', sortOrder: 100 },
  fields: [
    { kind: 'text', name: 'name', label: 'Name', half: true },
    { kind: 'slug', name: 'slug', label: 'Slug', from: 'name', half: true },
    { kind: 'text', name: 'code', label: 'Code', hint: '1 to 3 capital letters or numbers, such as MCP.', half: true },
    {
      kind: 'select',
      name: 'colour',
      label: 'Colour',
      options: colours.map((c) => ({ value: c, label: c[0]!.toUpperCase() + c.slice(1) })),
      half: true,
    },
    { kind: 'text', name: 'description', label: 'Description', hint: 'One line, shown on the category page.' },
    sortOrder,
  ],
};

const itemFields = (cats: Stored[]): Field[] => [
  { kind: 'text', name: 'name', label: 'Name', half: true },
  { kind: 'slug', name: 'slug', label: 'Slug', from: 'name', half: true },
  { kind: 'text', name: 'summary', label: 'One-line summary' },
  {
    kind: 'select',
    name: 'categoryId',
    label: 'Category',
    placeholder: 'Choose a category',
    options: cats.map((c) => ({ value: c.id, label: String(c.name) })),
    half: true,
  },
  {
    kind: 'select',
    name: 'relation',
    label: 'Relation',
    options: [
      { value: 'recommended', label: 'I recommend it' },
      { value: 'built', label: 'I built it' },
    ],
    half: true,
  },
  { kind: 'url', name: 'url', label: 'Link' },
  {
    kind: 'checkbox',
    name: 'isAffiliate',
    label: 'Affiliate link',
    hint: 'Shows "affiliate" beside the link, and the commission note on store pages.',
  },
  {
    kind: 'text',
    name: 'priceLabel',
    label: 'Price label',
    optional: true,
    hint: 'Leave empty for Amazon links.',
    half: true,
  },
  status,
  { kind: 'code', name: 'snippet', label: 'Install snippet', optional: true, hint: 'A command visitors can copy.' },
  { kind: 'markdown', name: 'why', label: (v) => (v.relation === 'built' ? 'Why I built it' : 'Why I recommend it') },
  { kind: 'image', name: 'imageId', label: 'Photo' },
  { kind: 'tags', name: 'tags', label: 'Tags', hint: 'Up to 6, separated by commas.', half: true },
  sortOrder,
  { kind: 'checkbox', name: 'isFeatured', label: 'Feature on Home' },
];

const itemBlank = {
  slug: '',
  name: '',
  summary: '',
  categoryId: '',
  url: '',
  relation: 'recommended',
  isAffiliate: false,
  priceLabel: null,
  snippet: null,
  why: null,
  imageId: null,
  tags: [],
  isFeatured: false,
  sortOrder: 100,
  status: 'draft',
};

export function ItemsAdmin() {
  const cats = useQuery({
    queryKey: ['/api/admin/categories'],
    queryFn: () => get<Stored[]>('/api/admin/categories'),
    staleTime: 0,
  });
  const kind: Kind = {
    path: 'items',
    title: 'Store items',
    singular: 'item',
    schema: itemInput,
    label: (i) => String(i.name),
    blank: itemBlank,
    fields: itemFields(cats.data ?? []),
  };
  return <ContentAdmin kind={kind} />;
}

export const CategoriesAdmin = () => <ContentAdmin kind={categories} />;
