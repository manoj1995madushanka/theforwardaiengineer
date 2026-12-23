import MarkdownIt from 'markdown-it';
import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

const highlighter = await createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
  langs: ['typescript', 'tsx', 'javascript', 'java', 'bash', 'json', 'python', 'sql', 'yaml', 'html', 'css'].map(
    (lang) => import(`shiki/langs/${lang}.mjs`),
  ),
});

const md = new MarkdownIt({
  html: false, // raw HTML in the source is shown as text, never run
  linkify: true,
  highlight: (code, lang) =>
    highlighter.codeToHtml(code, {
      lang: highlighter.getLoadedLanguages().includes(lang) ? lang : 'text',
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false, // colours come from CSS variables, so the code follows the theme
    }),
});

const cache = new Map<string, string>();

/** Markdown to safe HTML, rendered when read. The cache keeps it cheap and never goes stale. */
export function renderMarkdown(source: string) {
  let html = cache.get(source);
  if (html === undefined) {
    if (cache.size >= 500) cache.clear();
    html = md.render(source);
    cache.set(source, html);
  }
  return html;
}

export const readingMinutes = (source: string) => Math.max(1, Math.round(source.trim().split(/\s+/).length / 220));
