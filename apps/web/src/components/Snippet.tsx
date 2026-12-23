import { useEffect, useRef, useState } from 'react';

/** Long commands wrap rather than scroll, so they read on a phone and need no focusable scroll area.
 * S5: a dark code box with a yellow Copy button. It reads "Copied" for 2 seconds, and a live region says so. */
export function Snippet({ code, label }: { code: string; label?: string }) {
  const pre = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const t = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(t);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState('copied');
    } catch {
      // No clipboard access: select the text so the visitor can copy it themselves.
      const range = document.createRange();
      if (pre.current) range.selectNodeContents(pre.current);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      setState('failed');
    }
  };

  return (
    <div className="flex items-start rounded bg-[#262b31] text-[#eef0ec]">
      <pre
        ref={pre}
        className="min-w-0 flex-1 px-3.5 py-3 text-[14px]/[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]"
      >
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        className="m-1.5 min-h-11 flex-none cursor-pointer rounded-[3px] bg-sign px-2.5 text-[14px] font-semibold text-on-sign"
      >
        {state === 'copied' ? 'Copied' : 'Copy'}
        {label && <span className="sr-only"> {label}</span>}
      </button>
      <span className="sr-only" aria-live="polite">
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Selected. Press Control C or Command C to copy.' : ''}
      </span>
    </div>
  );
}
