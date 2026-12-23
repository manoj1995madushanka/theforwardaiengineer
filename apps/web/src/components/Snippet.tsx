import { useRef } from 'react';
import { CopyButton } from './CopyButton.js';

/** S5: a dark code box with a yellow Copy button. Long commands wrap rather than scroll, so they read on a phone and
 * need no focusable scroll area. */
export function Snippet({ code, label }: { code: string; label?: string }) {
  const text = useRef<HTMLElement>(null);
  return (
    <div className="flex items-start rounded bg-[#262b31] text-[#eef0ec]">
      <pre className="min-w-0 flex-1 px-3.5 py-3 text-[14px]/[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]">
        <code ref={text}>{code}</code>
      </pre>
      <CopyButton target={() => text.current} label={label} />
    </div>
  );
}
