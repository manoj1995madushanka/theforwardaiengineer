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
it('B3: puts every code block, fenced or indented, in its own box', () => {
  const h = renderMarkdown('```ts\nconst a = 1\n```\n\nText with `code`\n\n    indented <b>');
  expect(h.match(/<div class="code"><pre class="shiki/g)?.length).toBe(2);
  expect(h).toContain('indented &#x3C;b>');
});

it('B3: code is highlighted however slow the server is', () => {
  const colours = (html: string) => new Set(html.match(/--shiki-light:#\w+/g)).size;
  // Every look at the clock is a second later than the last. Shiki stops colouring a line after half a second.
  let now = 0;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
  const html = renderMarkdown("```typescript\nexport const port: number = 3000; // when it's slow\n```");
  clock.mockRestore();
  expect(colours(html)).toBeGreaterThanOrEqual(4);
});
