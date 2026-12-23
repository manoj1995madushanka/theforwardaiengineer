import { profile } from '@portfolio/shared';
import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useLocation } from 'react-router';

const HeadingRef = createContext<RefObject<HTMLHeadingElement | null> | null>(null);

/**
 * Every page renders inside Page. It sets document.title in the server's format, "<title> | Manoj Madushanka"
 * (Home omits title), and after a client-side navigation moves focus to the page's H1, so screen readers announce it.
 */
export function Page({ title, children }: { title?: string; children: ReactNode }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const firstLoad = useLocation().key === 'default';
  useEffect(() => {
    document.title = title ? `${title} | ${profile.name}` : `${profile.name} | ${profile.role}`;
    if (!firstLoad) h1.current?.focus({ preventScroll: true });
  }, [title, firstLoad]);
  return (
    <main>
      <HeadingRef.Provider value={h1}>{children}</HeadingRef.Provider>
    </main>
  );
}

/** The page's one h1. It takes focus after a client-side navigation. */
export function H1({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1 ref={useContext(HeadingRef)} tabIndex={-1} className={`outline-none ${className ?? ''}`}>
      {children}
    </h1>
  );
}
