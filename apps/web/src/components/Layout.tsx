import { profile, type Section } from '@portfolio/shared';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useSite } from '../api.js';
import { ThemeButton } from './ThemeButton.js';

const TABS: [Section, string][] = [
  ['work', 'Work'],
  ['store', 'Store'],
  ['blog', 'Blog'],
  ['videos', 'Videos'],
];

const tab =
  'inline-flex min-h-11 items-center rounded px-3 font-semibold whitespace-nowrap text-inherit no-underline hover:bg-black/10 aria-[current=page]:bg-on-sign aria-[current=page]:text-sign';

/** The arrow sign: the brand mark, also /favicon.svg. */
export function ArrowSign({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" className={className}>
      <rect width="34" height="34" rx="4" fill="#15181c" />
      <path d="M17 6 28 17.5H20.6V28H13.4V17.5H6Z" fill="#ffc20e" />
    </svg>
  );
}

/** Header with a tab for each section that has something published (G1), then About; the page; the footer. */
export function Layout() {
  const sections = useSite().data?.sections ?? [];
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-sign px-gutter py-3.5 text-on-sign">
        {/* The name takes the width that is left, so the row never wraps: a wide fallback font would push the page down. */}
        <div className="min-w-0 flex-1">
          <Link
            to="/"
            className="flex min-h-11 w-fit items-center gap-2.5 font-head text-[21px] font-bold whitespace-nowrap text-inherit no-underline"
          >
            <ArrowSign className="size-[34px] flex-none" />
            {profile.name}
          </Link>
        </div>
        <nav
          aria-label="Main"
          className="order-3 -mx-3 flex basis-full gap-0.5 overflow-x-auto wide:order-none wide:mx-0 wide:basis-auto"
        >
          {TABS.filter(([section]) => sections.includes(section)).map(([section, label]) => (
            <NavLink key={section} to={`/${section}`} className={tab}>
              {label}
            </NavLink>
          ))}
          <NavLink to="/about" className={tab}>
            About
          </NavLink>
        </nav>
        <ThemeButton />
      </header>
      <Outlet />
      <footer className="border-t border-line px-gutter pt-8 pb-11">
        <div className="mx-auto flex max-w-content flex-wrap gap-x-6.5 gap-y-2.5">
          <a href={`mailto:${profile.email}`}>Email</a>
          <a href={profile.links.linkedin}>LinkedIn</a>
          <a href={profile.links.github}>GitHub</a>
          <a href={profile.links.youtube}>YouTube</a>
          {sections.includes('blog') && <a href="/rss.xml">RSS</a>}
          <p className="max-w-none basis-full text-[15px] text-muted">
            Built with NestJS, React and PostgreSQL from a written spec.
          </p>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  );
}
