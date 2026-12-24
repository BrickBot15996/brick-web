import { useEffect, useSyncExternalStore } from 'react';

/**
 * The editors on screen that hold unsaved changes. EditorFrame registers its form here; Publish reads the list, so it can say
 * that a build will not include them and offer to save first.
 */
export interface DirtyForm {
  /** What is being edited, as its header names it. */
  title: string;
  /** Saves it. Resolves to false when something needs fixing first. */
  save: () => Promise<boolean>;
}

let forms: readonly DirtyForm[] = [];
const listeners = new Set<() => void>();
const set = (next: readonly DirtyForm[]) => { forms = next; listeners.forEach((l) => l()); };

export function useDirtyForms(): readonly DirtyForm[] {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => forms);
}

/** Lists the form while `dirty`; drops it when saved, discarded or unmounted. */
export function useRegisterDirty(dirty: boolean, title: string, save: () => Promise<boolean>): void {
  useEffect(() => {
    if (!dirty) return;
    const f: DirtyForm = { title, save };
    set([...forms, f]);
    return () => set(forms.filter((x) => x !== f));
  }, [dirty, title, save]);
}
