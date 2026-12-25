import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { get, request, RequestError } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { Empty, Failed, Loading } from '../components/States.js';
import { BusyButton } from './BusyButton.js';
import { EntityForm, type Schema } from './EntityForm.js';
import type { Field, Values } from './fields.js';

/** Admin data is always fetched fresh when a list or form opens (staleTime 0), so nothing shown is out of date. */
export type Stored = Values & { id: string; createdAt: string; updatedAt: string; status?: 'draft' | 'published' };

/** One kind of content in the admin: its list and its form. Projects, posts and videos add their own. */
export interface Kind {
  path: string; // the admin URL and the API's <kind>: /admin/items, /api/admin/items
  title: string; // "Store items"
  singular: string; // "item"
  schema: Schema;
  fields: Field[];
  blank: Values;
  label: (entry: Stored) => string;
}

/** A stored record without the fields the schema refuses (Trap 11), ready to PUT back. */
const toInput = ({ id: _id, createdAt: _c, updatedAt: _u, ...input }: Stored): Values => input;

const api = (kind: Kind, id?: string) => `/api/admin/${kind.path}${id ? `/${id}` : ''}`;

/** Lists and forms that change what visitors see also refresh the navigation tabs. */
function useRefresh(kind: Kind) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: [api(kind)] }),
      client.invalidateQueries({ queryKey: ['/api/site'] }),
    ]);
}

export function SignOut() {
  const client = useQueryClient();
  const signOut = useMutation({
    mutationFn: () => request<void>('POST', '/api/auth/logout'),
    onSuccess: () => client.setQueryData(['/api/auth/me'], false),
  });
  return (
    <>
      <BusyButton className="btn" onClick={() => signOut.mutate()} busy={signOut.isPending}>
        Sign out
      </BusyButton>
      {signOut.isError && (
        <p role="alert" className="text-error">
          Couldn't sign out. Try again.
        </p>
      )}
    </>
  );
}

const SECTIONS = [
  ['items', 'Store items'],
  ['categories', 'Categories'],
  ['projects', 'Projects'],
  ['posts', 'Posts'],
  ['videos', 'Videos'],
] as const;

/** The list on the left and the form on the right above 820 px (specs/4-design.md, "Admin"). */
export function ContentAdmin({ kind }: { kind: Kind }) {
  const [added, setAdded] = useState<string>(); // the id of the entry just added, until its form closes
  const sectionLink =
    'inline-flex min-h-11 items-center rounded px-3 font-semibold text-ink no-underline hover:bg-wash aria-[current=page]:bg-ink aria-[current=page]:text-paper';
  return (
    <Page title={kind.title}>
      <section className="band">
        <div>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Admin" className="flex flex-wrap gap-1">
              {SECTIONS.map(([path, title]) => (
                <NavLink key={path} to={`/admin/${path}`} className={sectionLink}>
                  {title}
                </NavLink>
              ))}
            </nav>
            <SignOut />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-9 wide:grid-cols-[300px_minmax(0,1fr)]">
            <div>
              <H1 className="text-[clamp(26px,3vw,36px)]">{kind.title}</H1>
              <p className="my-3.5">
                <Link to={`/admin/${kind.path}/new`} className="btn btn-fill">
                  Add {kind.singular}
                </Link>
              </p>
              <EntryList kind={kind} />
            </div>
            <div>
              <Routes>
                <Route
                  index
                  element={
                    <Empty>
                      Choose {kind.singular === 'item' ? 'an item' : `a ${kind.singular}`} to edit, or add one.
                    </Empty>
                  }
                />
                <Route path="new" element={<NewEntry kind={kind} onAdded={setAdded} />} />
                <Route path=":id" element={<EditEntry kind={kind} added={added} onAdded={setAdded} />} />
              </Routes>
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}

function EntryList({ kind }: { kind: Kind }) {
  const list = useQuery({ queryKey: [api(kind)], queryFn: () => get<Stored[]>(api(kind)), staleTime: 0 });
  const refresh = useRefresh(kind);
  const client = useQueryClient();
  const [error, setError] = useState<string>();

  const toggle = useMutation({
    // Changes only the status of what is stored now: the list may be older than the last edit.
    mutationFn: async (entry: Stored) =>
      request<Stored>('PUT', api(kind, entry.id), {
        ...toInput(await get<Stored>(api(kind, entry.id))),
        status: entry.status === 'published' ? 'draft' : 'published',
      }),
    onMutate: () => setError(undefined),
    onSuccess: (stored) => {
      client.setQueryData([api(kind, stored.id)], stored);
      return refresh();
    },
    onError: (e) =>
      setError(
        e instanceof RequestError ? `Couldn't change it: ${e.messages.join(' ')}` : "Couldn't change it. Try again.",
      ),
  });

  const what = kind.title.toLowerCase();
  if (list.isPending) return <Loading>Loading the {what}</Loading>;
  if (!list.data) return <Failed retry={() => void list.refetch()}>Couldn't load the {what}.</Failed>;
  if (!list.data.length) return <Empty>No {what} yet. Each one you add appears here.</Empty>;
  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-error">
          {error}
        </p>
      )}
      {list.isError && <Failed retry={() => void list.refetch()}>Couldn't refresh the {what}.</Failed>}
      <ul aria-label={kind.title}>
        {list.data.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line py-2">
            <NavLink
              to={`/admin/${kind.path}/${entry.id}`}
              className="min-h-11 content-center aria-[current=page]:font-semibold"
            >
              {kind.label(entry)}
            </NavLink>
            {entry.status && (
              <span className="flex items-center gap-2 text-[15px] text-muted">
                {entry.status === 'published' ? 'Published' : 'Draft'}
                <BusyButton
                  className="min-h-11 cursor-pointer rounded px-2 font-semibold text-link underline"
                  onClick={() => toggle.mutate(entry)}
                  busy={toggle.isPending}
                >
                  {entry.status === 'published' ? 'Unpublish' : 'Publish'}
                  <span className="sr-only"> {kind.label(entry)}</span>
                </BusyButton>
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

type OnAdded = (id: string | undefined) => void;

function NewEntry({ kind, onAdded }: { kind: Kind; onAdded: OnAdded }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const refresh = useRefresh(kind);
  return (
    <EntityForm
      key="new"
      heading={`Add ${kind.singular}`}
      fields={kind.fields}
      schema={kind.schema}
      initial={kind.blank}
      isNew
      onSave={(values) => request<Stored>('POST', api(kind), values)}
      onSaved={(stored) => {
        const entry = stored as Stored;
        client.setQueryData([api(kind, entry.id)], entry);
        void refresh();
        onAdded(entry.id);
        void navigate(`/admin/${kind.path}/${entry.id}`, { replace: true, state: { notice: 'Saved' } });
      }}
    />
  );
}

function EditEntry({ kind, added, onAdded }: { kind: Kind; added?: string; onAdded: OnAdded }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const client = useQueryClient();
  const refresh = useRefresh(kind);
  const entry = useQuery({ queryKey: [api(kind, id)], queryFn: () => get<Stored>(api(kind, id)), staleTime: 0 });

  useEffect(() => () => onAdded(undefined), [id, onAdded]);

  if (entry.isPending) return <Loading>Loading the {kind.singular}</Loading>;
  if (entry.error instanceof RequestError && entry.error.status === 404)
    return <Empty>This {kind.singular} no longer exists. Choose another from the list.</Empty>;
  if (!entry.data) return <Failed retry={() => void entry.refetch()}>Couldn't load the {kind.singular}.</Failed>;
  const form = (
    <EntityForm
      key={id}
      heading={`Edit ${kind.singular}`}
      fields={kind.fields}
      schema={kind.schema}
      initial={toInput(entry.data)}
      isNew={false}
      notice={notice}
      focusSave={added === id}
      onSave={(values) => request<Stored>('PUT', api(kind, id), values)}
      onSaved={(stored) => {
        client.setQueryData([api(kind, id)], stored);
        void refresh();
      }}
      onDelete={() => request<void>('DELETE', api(kind, id))}
      onDeleted={() => {
        client.removeQueries({ queryKey: [api(kind, id)] });
        void refresh();
        void navigate(`/admin/${kind.path}`, { replace: true });
      }}
    />
  );
  // A failed refresh keeps the form, and what was typed in it, on screen.
  return (
    <>
      {entry.isError && (
        <Failed retry={() => void entry.refetch()}>Couldn't check this {kind.singular} for newer changes.</Failed>
      )}
      {form}
    </>
  );
}
