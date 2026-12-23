import { useState, useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const subscribe = (onChange: () => void) => {
  darkQuery.addEventListener('change', onChange);
  return () => darkQuery.removeEventListener('change', onChange);
};
const systemTheme = (): Theme => (darkQuery.matches ? 'dark' : 'light');

/**
 * Follows the system until pressed. Then it sets data-theme on <html> and saves the choice under "theme",
 * which /theme.js applies before the first paint of the next page. Labelled with the theme it switches to.
 */
export function ThemeButton() {
  const system = useSyncExternalStore(subscribe, systemTheme);
  const [chosen, setChosen] = useState(() => document.documentElement.dataset.theme as Theme | undefined);
  const next: Theme = (chosen ?? system) === 'dark' ? 'light' : 'dark';

  const choose = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Storage can be blocked. The choice then lasts until the page is reloaded.
    }
    setChosen(next);
  };

  return (
    <button
      type="button"
      onClick={choose}
      className="inline-flex min-h-11 cursor-pointer items-center rounded px-3 font-semibold whitespace-nowrap hover:bg-black/10"
    >
      <span className="sr-only">Switch to </span>
      {next === 'dark' ? 'Dark' : 'Light'}
      <span className="sr-only"> theme</span>
    </button>
  );
}
