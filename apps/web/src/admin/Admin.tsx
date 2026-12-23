import { loginInput } from '@portfolio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { request, RequestError } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { Failed, Loading } from '../components/States.js';

const ME = ['/api/auth/me'];

/** Loaded only under /admin. Asks GET /api/auth/me first: 401 shows the sign-in form. The lists come in T07. */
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
          ) : me.data ? (
            <SignedIn />
          ) : (
            <SignIn />
          )}
        </div>
      </section>
    </Page>
  );
}

function SignedIn() {
  const client = useQueryClient();
  const signOut = useMutation({
    mutationFn: () => request<void>('POST', '/api/auth/logout'),
    onSuccess: () => client.setQueryData(ME, false),
  });
  return (
    <>
      <H1>Admin</H1>
      <p className="mt-4">
        <output>Signed in</output>
      </p>
      <p className="mt-6">
        <button type="button" className="btn" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
          Sign out
        </button>
      </p>
      {signOut.isError && (
        <p role="alert" className="mt-3 text-error">
          Couldn't sign out. Try again.
        </p>
      )}
    </>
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
        <button type="submit" className="btn btn-fill mt-6" disabled={login.isPending}>
          Sign in
        </button>
      </form>
    </>
  );
}
