import type { ReactNode } from 'react';

/** Loading text says what is loading: "Loading the store". */
export function Loading({ children }: { children: ReactNode }) {
  return <output className="block text-muted">{children}</output>;
}

/** An empty list explains what will appear there. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted">{children}</p>;
}

/** An error says what failed and offers the next step: "Couldn't load the store." and "Try again". */
export function Failed({ children, retry }: { children: ReactNode; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <p>{children}</p>
      <button type="button" className="btn" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
