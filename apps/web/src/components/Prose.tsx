/** The server's Markdown HTML (whyHtml, bodyHtml): rendered with raw HTML off, so it is safe to insert. T14 adds Copy buttons. */
export function Prose({ html, className }: { html: string; className?: string }) {
  return <div className={`prose ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
