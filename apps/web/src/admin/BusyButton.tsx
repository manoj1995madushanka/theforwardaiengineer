import type { ComponentProps } from 'react';

/**
 * A button that ignores presses while its work is under way. It is not `disabled` then, because that would take the
 * focus away and send a keyboard back to the top of the page (G4).
 */
export function BusyButton({ busy, onClick, ...rest }: ComponentProps<'button'> & { busy: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      aria-disabled={busy || undefined}
      onClick={(e) => (busy ? e.preventDefault() : onClick?.(e))}
    />
  );
}
