import MarkdownIt from 'markdown-it';
import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

const highlighter = await createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  themes: [import('shiki/themes/github-light-default.mjs'), import('shiki/themes/github-dark-default.mjs')],
  langs: ['typescript', 'tsx', 'javascript', 'java', 'bash', 'json', 'python', 'sql', 'yaml', 'html', 'css'].map(
    (lang) => import(`shiki/langs/${lang}.mjs`),
  ),
});

const md = new MarkdownIt({
  html: false, // raw HTML in the source is shown as text, never run
  linkify: true,
  highlight: (code, lang) =>
    // Without its last line break, which would show as an empty line and run a pasted command at once.
    highlighter.codeToHtml(code.replace(/\n$/, ''), {
      lang: highlighter.getLoadedLanguages().includes(lang) ? lang : 'text',
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false, // colours come from CSS variables, so the code follows the theme
      tokenizeTimeLimit: 0, // no limit: past 500 ms Shiki leaves a line plain, and the cache would keep it that way
    }),
});

// Every code block, fenced or indented, gets a box the page can put a Copy button in (B3).
const { fence } = md.renderer.rules;
md.renderer.rules.fence = (...args) => `<div class="code">${fence!(...args)}</div>\n`;
md.renderer.rules.code_block = md.renderer.rules.fence;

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
