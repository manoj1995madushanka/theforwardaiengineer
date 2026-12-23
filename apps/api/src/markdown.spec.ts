import { renderMarkdown } from './markdown.js';
it('escapes raw HTML, drops javascript: links, highlights code', () => {
  const h = renderMarkdown(
    '# Hi <script>alert(1)</script>\n\n[x](javascript:alert(1)) [ok](https://a.dev)\n\n```ts\nconst a = 1\n```\n\n```nope\nx\n```',
  );
  expect(h).not.toContain('<script>');
  expect(h).not.toContain('href="javascript');
  expect(h).toContain('href="https://a.dev"');
  expect(h).toContain('--shiki-dark');
  expect(h.match(/<pre/g)?.length).toBe(2);
});
