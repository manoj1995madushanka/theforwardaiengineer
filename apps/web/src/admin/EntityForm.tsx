import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router';
import { RequestError } from '../api.js';
import { BusyButton } from './BusyButton.js';
import {
  DateTimeInput,
  described,
  FieldShell,
  ImageField,
  input,
  labelOf,
  MarkdownField,
  TagsInput,
  type Field,
  type Values,
} from './fields.js';
import { VideoLinkField } from './VideoLinkField.js';

/** What EntityForm needs from a contract schema. Typed by shape, so the web app needs no Zod types. */
export interface Schema {
  safeParse(value: unknown): { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };
}

/** "Desk lamp (2024)" → "desk-lamp-2024" */
export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One form for every kind of content, driven by a list of fields (specs/2-architecture.md, "Admin forms").
 * It checks the contract schema on submit, shows each "<field>: <reason>" under its field, keeps everything typed,
 * fills the slug from the name until the slug is edited, and asks before leaving with unsaved changes.
 */
export function EntityForm({
  heading,
  fields,
  schema,
  initial,
  isNew,
  notice,
  focusSave = false,
  onSave,
  onSaved,
  onDelete,
  onDeleted,
}: {
  heading: string;
  fields: Field[];
  schema: Schema;
  /** The stored values. When they change while the form is open, fields not edited yet follow them. */
  initial: Values;
  isNew: boolean;
  /** Shown in the status line when the form opens, such as "Saved" after creating. */
  notice?: string;
  /** True when the form replaces the one the entry was just added with, so the keyboard stays on Save. */
  focusSave?: boolean;
  onSave: (values: Values) => Promise<unknown>;
  onSaved: (stored: unknown) => void;
  onDelete?: () => Promise<unknown>;
  onDeleted?: () => void;
}) {
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const save = useRef<HTMLButtonElement>(null);
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const [slugEdited, setSlugEdited] = useState(!isNew);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string>();
  const [status, setStatus] = useState(notice ?? '');
  const [busy, setBusy] = useState(false);

  // The stored record changed: a save, Publish in the list, or an edit in another tab. Keep only what was typed here,
  // so that saving never puts an old value back.
  if (!same(initial, seen)) {
    setSeen(initial);
    setSaved(initial);
    setValues(
      Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, same(values[k], saved[k]) ? v : values[k]])),
    );
  }

  const dirty = Object.keys(values).some((k) => !same(values[k], saved[k]));
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const leaving = useRef(false); // set just before a navigation this form starts itself

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('Leave without saving? Your changes will be lost.')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current && !leaving.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  useEffect(() => {
    if (!focusSave) return;
    const frame = requestAnimationFrame(() => save.current?.focus({ preventScroll: true })); // after Page's own focus
    return () => cancelAnimationFrame(frame);
  }, [focusSave]);

  // After a failed save, move focus to the first field with a problem.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [errors]);

  const set = (name: string, value: unknown) => change(name, () => value);
  const change = (name: string, to: (current: unknown) => unknown) => {
    leaving.current = false;
    setValues((v) => {
      const value = to(v[name]);
      const next = { ...v, [name]: value };
      const slug = fields.find((f) => f.kind === 'slug');
      if (slug && slug.kind === 'slug' && slug.from === name && !slugEdited) next[slug.name] = slugify(String(value));
      return next;
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setGeneral(undefined);
    setStatus('');
    const checked = schema.safeParse(values);
    if (!checked.success) {
      const found: Record<string, string> = {};
      for (const issue of checked.error?.issues ?? []) {
        const name = String(issue.path[0] ?? '');
        const field = fields.find((f) => f.name === name);
        if (!field) setGeneral(issue.message);
        else found[name] ??= field.kind === 'select' && values[name] === '' ? 'Choose one' : issue.message;
      }
      return setErrors(found);
    }
    setErrors({});
    setBusy(true);
    try {
      const stored = await onSave(values);
      setSaved(values);
      setStatus('Saved');
      leaving.current = true; // until the next edit, so onSaved may navigate
      onSaved(stored);
    } catch (e) {
      showServerErrors(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!onDelete) return;
    if (!window.confirm(`Delete "${String(values.name ?? values.title ?? '')}"? This can't be undone.`)) return;
    setGeneral(undefined);
    setBusy(true);
    try {
      await onDelete();
      leaving.current = true;
      onDeleted?.();
    } catch (e) {
      showServerErrors(e);
    } finally {
      setBusy(false);
    }
  };

  /** "<field>: <reason>" goes under that field; anything else goes at the top of the form. */
  const showServerErrors = (e: unknown) => {
    const messages = e instanceof RequestError ? e.messages : ['Something went wrong. Try again.'];
    const found: Record<string, string> = {};
    const other: string[] = [];
    for (const message of messages) {
      const [, name, reason] = /^(\w+): (.*)$/s.exec(message) ?? [];
      if (name && reason && fields.some((f) => f.name === name)) found[name] ??= reason;
      else other.push(message);
    }
    setErrors(found);
    setGeneral(other.join(' ') || undefined);
  };

  const control = (field: Field) => {
    const id = `${formId}-${field.name}`;
    const label = labelOf(field, values);
    const error = errors[field.name];
    const value = values[field.name];
    const hint = field.kind === 'slug' && !isNew ? 'Changing it breaks links to the old address.' : field.hint;
    const aria = described(id, hint, error);

    switch (field.kind) {
      case 'image':
        return (
          <ImageField
            id={id}
            label={label}
            value={(value as string | null) ?? null}
            onChange={(v) => set(field.name, v)}
            error={error}
          />
        );
      case 'markdown':
        return (
          <MarkdownField
            id={id}
            label={label}
            hint={hint}
            value={(value as string | null) ?? null}
            onChange={(v) => set(field.name, v)}
            error={error}
          />
        );
      case 'youtube':
        return (
          <VideoLinkField
            id={id}
            label={label}
            hint={hint}
            value={String(value ?? '')}
            onChange={(v) => set(field.name, v)}
            title={String(values[field.fills] ?? '')}
            onTitle={(next) => change(field.fills, (current) => next(String(current ?? '')))}
            error={error}
          />
        );
      case 'checkbox':
        return (
          <div className="mt-4">
            <label className="flex min-h-11 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => set(field.name, e.target.checked)}
                className="size-5"
                {...described(id, field.hint, error)}
              />
              {label}
            </label>
            {field.hint && (
              <p id={`${id}-hint`} className="text-[15px] text-muted">
                {field.hint}
              </p>
            )}
          </div>
        );
    }

    let element;
    switch (field.kind) {
      case 'select':
        element = (
          <select
            id={id}
            value={String(value ?? '')}
            onChange={(e) => set(field.name, e.target.value)}
            className={input}
            {...aria}
          >
            {field.placeholder !== undefined && <option value="">{field.placeholder}</option>}
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        );
        break;
      case 'number':
        element = (
          <input
            id={id}
            type="number"
            inputMode="numeric"
            value={String(value ?? '')}
            onChange={(e) => set(field.name, e.target.value === '' ? null : Number(e.target.value))}
            className={input}
            {...aria}
          />
        );
        break;
      case 'datetime':
        element = (
          <DateTimeInput
            id={id}
            value={(value as string | null) ?? null}
            onChange={(v) => set(field.name, v)}
            aria={aria}
          />
        );
        break;
      case 'tags':
        element = (
          <TagsInput id={id} value={(value as string[]) ?? []} onChange={(v) => set(field.name, v)} aria={aria} />
        );
        break;
      case 'textarea':
      case 'code':
        element = (
          <textarea
            id={id}
            rows={field.kind === 'code' ? 3 : 4}
            value={String(value ?? '')}
            onChange={(e) => set(field.name, field.optional && e.target.value === '' ? null : e.target.value)}
            className={`${input} ${field.kind === 'code' ? 'font-mono text-[15px]' : ''}`}
            {...aria}
          />
        );
        break;
      default:
        element = (
          <input
            id={id}
            type={field.kind === 'url' ? 'url' : 'text'}
            value={String(value ?? '')}
            onChange={(e) => {
              if (field.kind === 'slug') setSlugEdited(true);
              const optional = 'optional' in field && field.optional;
              set(field.name, optional && e.target.value === '' ? null : e.target.value);
            }}
            className={input}
            {...aria}
          />
        );
    }
    return (
      <FieldShell id={id} label={label} hint={hint} error={error}>
        {element}
      </FieldShell>
    );
  };

  // Half-width fields pair up into rows of two above 820 px.
  const rows: Field[][] = [];
  for (const field of fields) {
    const last = rows.at(-1);
    if (field.half && last?.length === 1 && last[0]!.half) last.push(field);
    else rows.push([field]);
  }

  return (
    <form ref={form} onSubmit={(e) => void submit(e)} noValidate aria-labelledby={`${formId}-heading`}>
      <h2 id={`${formId}-heading`}>{heading}</h2>
      {general && (
        <p role="alert" className="mt-4 rounded border border-error p-3 text-error">
          {general}
        </p>
      )}
      {rows.map((row) =>
        row.length === 2 ? (
          <div key={row[0]!.name} className="grid gap-x-4 wide:grid-cols-2">
            <div>{control(row[0]!)}</div>
            <div>{control(row[1]!)}</div>
          </div>
        ) : (
          <div key={row[0]!.name}>{control(row[0]!)}</div>
        ),
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <BusyButton ref={save} type="submit" className="btn btn-fill" busy={busy}>
          Save
        </BusyButton>
        {onDelete && (
          <BusyButton className="btn" onClick={() => void remove()} busy={busy}>
            Delete
          </BusyButton>
        )}
        <output className="text-muted">{status}</output>
      </div>
    </form>
  );
}
