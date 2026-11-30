import { useTypes } from '../lib/data/hooks';
import type { StockType } from '../lib/data';
import { FieldShell, describe } from '@brickbot/ui';

export const NEW_TYPE = '__new__';

/**
 * The type select: every type, an optional leading choice (e.g. "No type"), and "New type…", which reveals a name field.
 * `value` is a type name, '' for the leading choice, or NEW_TYPE. Pair it with `resolveType` on submit.
 */
export function TypeField({ id, label = 'Type', empty = 'No type', value, onChange, newName, onNewName, error }: {
  id: string; label?: string; empty?: string; value: string; onChange: (v: string) => void; newName: string; onNewName: (v: string) => void; error?: string;
}) {
  const types = useTypes().data ?? [];
  return (
    <>
      <FieldShell id={id} label={label} error={value === NEW_TYPE ? undefined : error}>
        <select id={id} className="input input--select" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{empty}</option>
          {types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          <option value={NEW_TYPE}>New type…</option>
        </select>
      </FieldShell>
      {value === NEW_TYPE && (
        <FieldShell id={`${id}-new`} label="New type name" error={error}>
          <input id={`${id}-new`} className="input" value={newName} maxLength={40} autoComplete="off" onChange={(e) => onNewName(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describe(`${id}-new`, null, error)} />
        </FieldShell>
      )}
    </>
  );
}

/** The type name to send: the picked one, or the new one created now (an existing type of the same name is reused). null = no type. */
export async function resolveType(value: string, newName: string, types: StockType[], create: (name: string) => Promise<unknown>): Promise<string | null> {
  if (value !== NEW_TYPE) return value || null;
  const name = newName.trim();
  if (!name) throw new Error('Type a name for the new type.');
  const existing = types.find((t) => t.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing.name;
  await create(name);
  return name;
}
