import { useEffect, useId, useState, type ReactNode } from 'react';
import type { EditOp } from '../../lib/contractDoc';
import { getAt, pointerKey, type Pointer } from '../../lib/pointer';
import { useContract } from '../useContract';

export function labelize(name: string): string {
  const spaced = name.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function asText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

const control =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500';

export function FieldErrors({ pointer }: { pointer: Pointer }) {
  const { errorIndex } = useContract();
  const errors = errorIndex.errorsAt(pointer);
  if (!errors.length) return null;
  return (
    <ul className="mt-1 space-y-0.5">
      {errors.map((error, index) => (
        <li key={index} className="text-xs text-red-600">{error.message}</li>
      ))}
    </ul>
  );
}

function FieldShell({
  label,
  pointer,
  required,
  hint,
  action,
  children,
}: {
  label: string;
  pointer: Pointer;
  required?: boolean;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { errorIndex, setActivePointer } = useContract();
  const invalid = errorIndex.errorsAt(pointer).length > 0;
  return (
    <label
      className="block"
      data-pointer={pointerKey(pointer)}
      onFocus={() => setActivePointer(pointer)}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={`text-xs font-medium ${invalid ? 'text-red-700' : 'text-slate-600'}`}>
          {label}{required ? ' *' : ''}
        </span>
        {action}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
      <FieldErrors pointer={pointer} />
    </label>
  );
}

export function TextField({
  pointer,
  label,
  required,
  hint,
  suggestions,
  action,
  placeholder,
}: {
  pointer: Pointer;
  label: string;
  required?: boolean;
  hint?: string;
  suggestions?: string[];
  action?: ReactNode;
  placeholder?: string;
}) {
  const { data, edit } = useContract();
  const remote = asText(getAt(data, pointer));
  const [local, setLocal] = useState(remote);
  const listId = useId();
  useEffect(() => { setLocal(remote); }, [remote]);

  return (
    <FieldShell label={label} pointer={pointer} required={required} hint={hint} action={action}>
      <input
        className={control}
        value={local}
        placeholder={placeholder}
        list={suggestions?.length ? listId : undefined}
        onChange={(event) => setLocal(event.target.value)}
        onBlur={() => {
          if (local === remote) return;
          edit({ op: 'set', path: pointer, value: local, deleteIfEmpty: !required });
        }}
      />
      {suggestions && suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((item) => <option key={item} value={item} />)}
        </datalist>
      )}
    </FieldShell>
  );
}

export function TextArea({
  pointer,
  label,
  required,
  hint,
  rows = 3,
}: {
  pointer: Pointer;
  label: string;
  required?: boolean;
  hint?: string;
  rows?: number;
}) {
  const { data, edit } = useContract();
  const remote = asText(getAt(data, pointer));
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <FieldShell label={label} pointer={pointer} required={required} hint={hint}>
      <textarea
        className={control}
        rows={rows}
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        onBlur={() => {
          if (local === remote) return;
          edit({ op: 'set', path: pointer, value: local, deleteIfEmpty: !required });
        }}
      />
    </FieldShell>
  );
}

export function SelectField({
  pointer,
  label,
  options,
  required,
  hint,
}: {
  pointer: Pointer;
  label: string;
  options: string[];
  required?: boolean;
  hint?: string;
}) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const value = typeof current === 'string' ? current : '';
  const choices = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <FieldShell label={label} pointer={pointer} required={required} hint={hint}>
      <select
        className={control}
        value={value}
        onChange={(event) => {
          edit({ op: 'set', path: pointer, value: event.target.value, deleteIfEmpty: !required });
        }}
      >
        {!required && <option value="">—</option>}
        {choices.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </FieldShell>
  );
}

export function NumberField({
  pointer,
  label,
  required,
  integer,
  hint,
}: {
  pointer: Pointer;
  label: string;
  required?: boolean;
  integer?: boolean;
  hint?: string;
}) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const remote = typeof current === 'number' ? String(current) : '';
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <FieldShell label={label} pointer={pointer} required={required} hint={hint}>
      <input
        className={control}
        inputMode="decimal"
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        onBlur={() => {
          if (local.trim() === remote) return;
          if (!local.trim()) {
            edit({ op: 'set', path: pointer, value: '', deleteIfEmpty: !required });
            return;
          }
          const parsed = Number(local);
          if (Number.isNaN(parsed)) return;
          edit({ op: 'set', path: pointer, value: integer ? Math.trunc(parsed) : parsed, deleteIfEmpty: false });
        }}
      />
    </FieldShell>
  );
}

export function BooleanField({ pointer, label, hint }: { pointer: Pointer; label: string; hint?: string }) {
  const { data, edit, setActivePointer } = useContract();
  const checked = getAt(data, pointer) === true;
  return (
    <label className="flex items-start gap-2 text-sm text-slate-700" data-pointer={pointerKey(pointer)} onFocus={() => setActivePointer(pointer)}>
      <input
        type="checkbox"
        className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        checked={checked}
        onChange={(event) => edit({ op: 'set', path: pointer, value: event.target.checked, deleteIfEmpty: false })}
      />
      <span>
        {label}
        {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
        <FieldErrors pointer={pointer} />
      </span>
    </label>
  );
}

export function TagsField({ pointer, label, hint }: { pointer: Pointer; label: string; hint?: string }) {
  const { data, edit } = useContract();
  const raw = getAt(data, pointer);
  const tags = Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
  const [draft, setDraft] = useState('');

  const commit = (next: string[]) => {
    edit({ op: 'set', path: pointer, value: next.length ? next : '', deleteIfEmpty: true });
  };

  return (
    <FieldShell label={label} pointer={pointer} hint={hint}>
      <div className={`${control} flex flex-wrap gap-1.5`}>
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-800"
            onClick={() => commit(tags.filter((item) => item !== tag))}
            title="Remove tag"
          >
            {tag} ×
          </button>
        ))}
        <input
          className="min-w-[8rem] flex-1 border-0 p-0 text-sm focus:outline-none focus:ring-0"
          value={draft}
          placeholder="Add tag"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ',') return;
            event.preventDefault();
            const next = draft.trim();
            if (!next || tags.includes(next)) {
              setDraft('');
              return;
            }
            commit([...tags, next]);
            setDraft('');
          }}
          onBlur={() => {
            const next = draft.trim();
            if (!next || tags.includes(next)) return;
            commit([...tags, next]);
            setDraft('');
          }}
        />
      </div>
    </FieldShell>
  );
}

export function AnyValueField({
  pointer,
  label,
  required,
  hint,
}: {
  pointer: Pointer;
  label: string;
  required?: boolean;
  hint?: string;
}) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const remote = current == null ? '' : typeof current === 'string' ? current : JSON.stringify(current);
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <FieldShell label={label} pointer={pointer} required={required} hint={hint ?? 'Numbers, true/false, and JSON are stored as typed values.'}>
      <input
        className={control}
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        onBlur={() => {
          if (local === remote) return;
          edit({ op: 'set', path: pointer, value: coerceAny(local), deleteIfEmpty: !required });
        }}
      />
    </FieldShell>
  );
}

export function coerceAny(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export function ExamplesField({ pointer }: { pointer: Pointer }) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const remote = Array.isArray(current)
    ? current.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n')
    : '';
  const [local, setLocal] = useState(remote);
  useEffect(() => { setLocal(remote); }, [remote]);
  return (
    <FieldShell label="Examples" pointer={pointer} hint="One example per line.">
      <textarea
        className={control}
        rows={3}
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        onBlur={() => {
          if (local === remote) return;
          const items = local.split('\n').map((line) => line.trim()).filter(Boolean);
          edit({ op: 'set', path: pointer, value: items.length ? items : '', deleteIfEmpty: true });
        }}
      />
    </FieldShell>
  );
}

const miniBtn =
  'text-[11px] px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40';

export function ArrayEditor({
  pointer,
  label,
  emptyItem,
  addLabel = 'Add',
  children,
}: {
  pointer: Pointer;
  label: string;
  emptyItem: unknown;
  addLabel?: string;
  children: (index: number) => ReactNode;
}) {
  const { data, edit } = useContract();
  const items = Array.isArray(getAt(data, pointer)) ? (getAt(data, pointer) as unknown[]) : [];
  return (
    <div className="space-y-2" data-pointer={pointerKey(pointer)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">{label}</h3>
        <button
          type="button"
          className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
          onClick={() => edit({ op: 'append', path: pointer, value: emptyItem })}
        >
          {addLabel}
        </button>
      </div>
      <FieldErrors pointer={pointer} />
      {items.length === 0 && <p className="text-xs text-slate-400">None yet.</p>}
      {items.map((_, index) => (
        <div key={index} className="rounded-lg border border-slate-200 p-3 space-y-3 bg-slate-50/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">#{index + 1}</span>
            <span className="flex gap-1">
              <button type="button" className={miniBtn} disabled={index === 0} onClick={() => edit({ op: 'move', path: pointer, from: index, to: index - 1 })}>Up</button>
              <button type="button" className={miniBtn} disabled={index === items.length - 1} onClick={() => edit({ op: 'move', path: pointer, from: index, to: index + 1 })}>Down</button>
              <button type="button" className={miniBtn} onClick={() => edit({ op: 'delete', path: [...pointer, index] })}>Remove</button>
            </span>
          </div>
          {children(index)}
        </div>
      ))}
    </div>
  );
}

export function KeyValueList({ pointer, label, omit = [] }: { pointer: Pointer; label: string; omit?: string[] }) {
  const { data, edit } = useContract();
  const current = getAt(data, pointer);
  const entries = current && typeof current === 'object' && !Array.isArray(current)
    ? Object.entries(current as Record<string, unknown>).filter(([name]) => !omit.includes(name))
    : [];
  const [key, setKey] = useState('');
  const [val, setVal] = useState('');

  const write = (name: string, value: unknown) => {
    const op: EditOp = { op: 'set', path: [...pointer, name], value, deleteIfEmpty: value === '' };
    edit(op);
  };

  return (
    <div className="space-y-2" data-pointer={pointerKey(pointer)}>
      <h3 className="text-sm font-semibold text-slate-800">{label}</h3>
      <FieldErrors pointer={pointer} />
      {entries.map(([name, value]) => (
        <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-end">
          <TextField pointer={[...pointer, name]} label={name} />
          <button type="button" className={miniBtn} onClick={() => edit({ op: 'delete', path: [...pointer, name] })}>Remove</button>
          <span className="sr-only">{typeof value}</span>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 items-end">
        <input className={control + ' mt-0 max-w-[12rem]'} placeholder="Key" value={key} onChange={(event) => setKey(event.target.value)} />
        <input className={control + ' mt-0 max-w-[16rem]'} placeholder="Value" value={val} onChange={(event) => setVal(event.target.value)} />
        <button
          type="button"
          className={miniBtn}
          onClick={() => {
            const name = key.trim();
            if (!name) return;
            write(name, coerceAny(val));
            setKey('');
            setVal('');
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
}

export function grid2(children: ReactNode) {
  return <div className="grid sm:grid-cols-2 gap-3">{children}</div>;
}
