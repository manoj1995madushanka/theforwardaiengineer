import type { Colour } from '@portfolio/shared';

/** Whole class names, so Tailwind finds them. White text passes AA on each (5.88:1 to 17.81:1). */
const BG: Record<Colour, string> = {
  blue: 'bg-cat-blue',
  red: 'bg-cat-red',
  green: 'bg-cat-green',
  purple: 'bg-cat-purple',
  brown: 'bg-cat-brown',
  ink: 'bg-cat-ink',
};

/** The category code, white on the category colour. Always shown next to the name, never alone. */
export function CodeBadge({ code, colour }: { code: string; colour: Colour }) {
  return (
    <span
      className={`inline-grid h-[30px] min-w-[34px] flex-none place-items-center rounded-[3px] px-[7px] font-head text-base font-bold text-white ${BG[colour]}`}
    >
      {code}
    </span>
  );
}
