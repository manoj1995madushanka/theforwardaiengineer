import { useEffect, useState } from 'react';

/** S5, B3: copies the text of `target`. It reads "Copied" for 2 seconds, and a live region says so. */
export function CopyButton({ target, label }: { target: () => HTMLElement | null; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const t = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(t);
  }, [state]);

  const copy = async () => {
    const code = target();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      setState('copied');
    } catch {
      // No clipboard access: select the text so the visitor can copy it themselves.
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      setState('failed');
    }
  };

  return (
    <>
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
    </>
  );
}
