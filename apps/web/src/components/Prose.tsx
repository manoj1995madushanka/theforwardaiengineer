import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CopyButton } from './CopyButton.js';

/**
 * The server's Markdown HTML (whyHtml, bodyHtml): rendered with raw HTML off, so it is safe to insert. The server wraps
 * each code block in `.code`, and this adds a Copy button to each one (B3).
 */
export function Prose({ html, className }: { html: string; className?: string }) {
  const content = useRef<HTMLDivElement>(null);
  const [blocks, setBlocks] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => setBlocks([...content.current!.querySelectorAll<HTMLElement>('.code')]), [html]);
  return (
    <>
      <div ref={content} className={`prose ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
      {blocks.map((block, i) => createPortal(<CopyButton target={() => block.querySelector('code')} />, block, `${i}`))}
    </>
  );
}
