import { loginInput } from '@portfolio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { request, RequestError } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { Failed, Loading } from '../components/States.js';
import { BusyButton } from './BusyButton.js';
import { PostsAdmin } from './posts.js';
import { ProjectsAdmin } from './projects.js';
import { CategoriesAdmin, ItemsAdmin } from './store.js';
import { VideosAdmin } from './videos.js';

const ME = ['/api/auth/me'];

/** Loaded only under /admin. Asks GET /api/auth/me first: 401 shows the sign-in form. */
export default function Admin() {
  const me = useQuery({
    queryKey: ME,
    queryFn: () =>
      request<void>('GET', '/api/auth/me').then(
        () => true,
        (e: unknown) => {
          if (e instanceof RequestError && e.status === 401) return false;
          throw e;
        },
      ),
    staleTime: 0,
  });

  if (me.data) return <AdminShell />;
  return (
    <Page title="Admin">
      <section className="band">
        <div className="max-w-[480px]!">
          {me.isPending ? (
            <>
              <H1>Admin</H1>
              <div className="mt-4">
                <Loading>Checking whether you're signed in</Loading>
              </div>
            </>
          ) : me.isError ? (
            <>
              <H1>Admin</H1>
              <div className="mt-4">
                <Failed retry={() => void me.refetch()}>Couldn't check whether you're signed in.</Failed>
              </div>
            </>
          ) : (
            <SignIn />
          )}
        </div>
      </section>
    </Page>
  );
}

/** Signed in: one list and form per kind of content. */
function AdminShell() {
  return (
    <Routes>
      <Route path="items/*" element={<ItemsAdmin />} />
      <Route path="categories/*" element={<CategoriesAdmin />} />
      <Route path="projects/*" element={<ProjectsAdmin />} />
      <Route path="posts/*" element={<PostsAdmin />} />
      <Route path="videos/*" element={<VideosAdmin />} />
      <Route path="*" element={<Navigate to="/admin/items" replace />} />
    </Routes>
  );
}

/** "password: Wrong password" → "Wrong password". Other messages stay whole. */
const reason = (message: string) => message.replace(/^password: /, '');

function SignIn() {
  const client = useQueryClient();
  const id = useId();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const login = useMutation({
    mutationFn: (body: { password: string }) => request<void>('POST', '/api/auth/login', body),
    onSuccess: () => client.setQueryData(ME, true),
    onError: (e) => {
      if (e instanceof RequestError && e.status === 429) setError('Too many attempts. Wait a minute, then try again.');
      else if (e instanceof RequestError) setError(reason(e.messages[0] ?? 'Something went wrong. Try again.'));
      else setError('Something went wrong. Try again.');
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const checked = loginInput.safeParse({ password });
    if (!checked.success) return setError('Enter your password');
    setError(undefined);
    login.mutate(checked.data);
  };

  return (
    <>
      <H1>Sign in</H1>
      <form onSubmit={submit} noValidate className="mt-6">
        {/* Lets password managers save the sign-in. There is no username. */}
        <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />
        <label htmlFor={id} className="block font-semibold">
          Password
        </label>
        <input
          id={id}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1.5 block min-h-11 w-full rounded border border-muted bg-paper px-3 py-2 text-base text-ink"
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-1.5 text-[15px] text-error">
            {error}
          </p>
        )}
        <BusyButton type="submit" className="btn btn-fill mt-6" busy={login.isPending}>
          Sign in
        </BusyButton>
      </form>
    </>
  );
}
