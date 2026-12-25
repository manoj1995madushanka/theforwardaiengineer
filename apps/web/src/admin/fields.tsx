import { useRef, useState, type ReactNode } from 'react';
import { request, RequestError } from '../api.js';
import { Prose } from '../components/Prose.js';
import { BusyButton } from './BusyButton.js';

export type Values = Record<string, unknown>;

interface Base {
  name: string;
  /** A function when the label depends on other fields, such as "Why I built it". */
  label: string | ((values: Values) => string);
  hint?: string;
  /** Shares a row with the next half field above 820 px. */
  half?: boolean;
}

export type Field = Base &
  (
    | { kind: 'text' | 'url' | 'textarea' | 'code'; optional?: boolean }
    | { kind: 'slug'; from: string }
    | { kind: 'number' }
    | { kind: 'datetime' }
    | { kind: 'checkbox' }
    | { kind: 'select'; options: { value: string; label: string }[]; placeholder?: string }
    | { kind: 'tags' }
    | { kind: 'markdown' }
    | { kind: 'image' }
    | { kind: 'youtube'; fills: string } // stores the video's id, and fills the field named here with its title
  );

/** Fields several kinds of content share. */
export const status: Field = {
  kind: 'select',
  name: 'status',
  label: 'Status',
  options: [
    { value: 'draft', label: 'Draft' },
    { value: 'published', label: 'Published' },
  ],
  half: true,
};
export const sortOrder: Field = {
  kind: 'number',
  name: 'sortOrder',
  label: 'Sort order',
  hint: 'Lower comes first.',
  half: true,
};

export const publishedAt: Field = {
  kind: 'datetime',
  name: 'publishedAt',
  label: 'Publish date',
  hint: "Leave empty to use the moment you publish. A future date doesn't delay it.",
  half: true,
};

export const labelOf = (field: Field, values: Values) =>
  typeof field.label === 'function' ? field.label(values) : field.label;

export const input =
  'mt-1.5 block min-h-11 w-full rounded border border-muted bg-paper px-3 py-2 text-base text-ink aria-invalid:border-error';

/** The id, label and messages every field shares. The control comes from `children`. */
export function FieldShell({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[15px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[15px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria attributes that tie a control to its hint and error. */
export const described = (id: string, hint?: string, error?: string) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
});

export interface Uploaded {
  id: string;
  url: string;
  width: number;
  height: number;
  alt: string;
}

/** POST /api/admin/media. Messages come back without the "file: " or "alt: " prefix. */
export async function upload(file: File, alt: string): Promise<Uploaded> {
  const body = new FormData();
  body.append('alt', alt);
  body.append('file', file);
  const res = await fetch('/api/admin/media', { method: 'POST', body }).catch(() => null);
  if (!res) throw new Error("Couldn't reach the server. Try again.");
  if (res.ok) return (await res.json()) as Uploaded;
  if (res.status === 413) throw new Error('This image is over 5 MB. Choose a smaller one.');
  const error = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  const message = [error?.message ?? 'The upload failed. Try again.'].flat()[0]!;
  throw new Error(message.replace(/^(file|alt): /, ''));
}

/** A file and its required description, uploaded together. Used by the image field and "Insert image". */
function UploadControls({
  id,
  noun,
  action,
  onUploaded,
}: {
  id: string;
  noun: string;
  action: string;
  onUploaded: (image: Uploaded) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return setError(`Choose ${noun === 'Photo' ? 'a photo' : 'an image'} first`);
    if (!alt.trim()) return setError("Add a description of what it shows, for people who can't see it");
    setError(undefined);
    setBusy(true);
    try {
      onUploaded(await upload(file, alt.trim()));
      setAlt('');
      if (fileRef.current) fileRef.current.value = '';
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 grid gap-x-4 rounded border border-line p-3 wide:grid-cols-2">
      <div>
        <label htmlFor={`${id}-file`} className="block text-[15px] font-semibold">
          {noun} file
        </label>
        <input
          ref={fileRef}
          id={`${id}-file`}
          type="file"
          accept="image/*"
          className="mt-1.5 block min-h-11 w-full text-[15px]"
        />
      </div>
      <div>
        <label htmlFor={`${id}-alt`} className="block text-[15px] font-semibold">
          {noun} description
        </label>
        <input
          id={`${id}-alt`}
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          className={input}
          {...described(`${id}-upload`, undefined, error)}
        />
      </div>
      <div className="wide:col-span-2">
        <BusyButton className="btn mt-3" onClick={() => void send()} busy={busy}>
          {busy ? 'Uploading…' : action}
        </BusyButton>
        {error && (
          <p id={`${id}-upload-error`} role="alert" className="mt-1 text-[15px] text-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** D5: upload with a required description, then a preview. The value is the image's id. */
export function ImageField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  error?: string;
}) {
  const [uploaded, setUploaded] = useState<Uploaded>();
  const alt = uploaded && uploaded.id === value ? uploaded.alt : 'Current photo';
  return (
    <fieldset className="mt-4">
      <legend className="font-semibold">{label}</legend>
      {value && (
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <img src={`/media/${value}`} alt={alt} className="aspect-video w-full max-w-xs rounded-md object-cover" />
          <button type="button" className="btn" onClick={() => onChange(null)}>
            Remove photo
          </button>
        </div>
      )}
      <UploadControls
        id={id}
        noun="Photo"
        action={value ? 'Upload a new photo' : 'Upload photo'}
        onUploaded={(image) => {
          setUploaded(image);
          onChange(image.id);
        }}
      />
      {error && <p className="mt-1 text-[15px] text-error">{error}</p>}
    </fieldset>
  );
}

/** Write and Preview tabs; "Insert image" uploads one and places it at the cursor (D5). */
export function MarkdownField({
  id,
  label,
  hint,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [preview, setPreview] = useState<{ html?: string; error?: string }>({});

  const showPreview = async () => {
    setMode('preview');
    setPreview({});
    try {
      setPreview(await request<{ html: string }>('POST', '/api/admin/markdown', { markdown: value ?? '' }));
    } catch (e) {
      setPreview({ error: e instanceof RequestError ? e.messages[0] : "Couldn't load the preview. Try again." });
    }
  };

  const insert = (image: Uploaded) => {
    const text = value ?? '';
    const el = area.current;
    const [start, end] = el ? [el.selectionStart, el.selectionEnd] : [text.length, text.length];
    const tag = `![${image.alt}](${image.url})`;
    onChange(text.slice(0, start) + tag + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + tag.length, start + tag.length);
    });
  };

  const tab = 'min-h-11 cursor-pointer rounded px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper';
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <fieldset className="flex gap-1">
          <legend className="sr-only">{label}: view</legend>
          <button type="button" className={tab} aria-pressed={mode === 'write'} onClick={() => setMode('write')}>
            Write
          </button>
          <button type="button" className={tab} aria-pressed={mode === 'preview'} onClick={() => void showPreview()}>
            Preview
          </button>
        </fieldset>
      </div>
      <textarea
        ref={area}
        id={id}
        rows={8}
        hidden={mode === 'preview'}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        className={`${input} font-mono text-[15px]`}
        {...described(id, hint, error)}
      />
      {mode === 'preview' && (
        <div className="mt-1.5 min-h-24 rounded border border-line p-3" aria-live="polite">
          {preview.html !== undefined ? (
            <Prose html={preview.html} />
          ) : (
            <p className="text-muted">{preview.error ?? 'Loading the preview'}</p>
          )}
        </div>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[15px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[15px] text-error">
          {error}
        </p>
      )}
      {mode === 'write' && <UploadControls id={`${id}-image`} noun="Image" action="Insert image" onUploaded={insert} />}
    </div>
  );
}

const parseTags = (text: string) =>
  text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

/**
 * Comma-separated text, sent as an array. Keeps what is typed, so "a, " doesn't lose its comma, until the tags
 * themselves change elsewhere.
 */
export function TagsInput({
  id,
  value,
  onChange,
  aria,
}: {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  aria: ReturnType<typeof described>;
}) {
  const [typed, setTyped] = useState('');
  const text = parseTags(typed).join() === value.join() ? typed : value.join(', ');
  return (
    <input
      id={id}
      value={text}
      onChange={(e) => {
        setTyped(e.target.value);
        onChange(parseTags(e.target.value));
      }}
      className={input}
      {...aria}
    />
  );
}

/** An ISO date as the local "2026-12-23T19:30" a datetime-local input needs. Empty for anything that isn't a date. */
const toLocal = (iso: string | null) => {
  const d = new Date(iso ?? '');
  if (Number.isNaN(d.getTime())) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  return `${day}T${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** A date and time in the browser's time zone, kept as ISO. A half-typed one is kept too, for the schema to refuse. */
export function DateTimeInput({
  id,
  value,
  onChange,
  aria,
}: {
  id: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  aria: ReturnType<typeof described>;
}) {
  const read = (el: HTMLInputElement) =>
    onChange(el.validity.badInput ? 'incomplete' : el.value ? new Date(el.value).toISOString() : null);
  return (
    <input
      id={id}
      type="datetime-local"
      max="9999-12-31T23:59"
      value={toLocal(value)}
      onChange={(e) => read(e.target)}
      // Browsers report no change while a date is half typed, or when a half-typed one is cleared.
      onBlur={(e) => (e.target.validity.badInput || value === 'incomplete') && read(e.target)}
      className={input}
      {...aria}
    />
  );
}
