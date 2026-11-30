import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '@brickbot/ui';
import { buildInventoryCsv, download } from '../lib/csv';
import { useParts } from '../lib/data/hooks';
import { Glyph } from '../lib/icons';
import { useToast } from '../lib/toast';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Saves the whole inventory as CSV, built in the browser (the free-tier backup); one line per non-zero bucket, same shape the
 * importer reads. Every entry point asks first: call `ask()` and render `dialog` (it is null while closed). `onDone` runs after
 * the member confirms or cancels (the phone menu closes itself there).
 */
export function useDownloadCsv(onDone?: () => void) {
  const parts = useParts();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const close = () => { setOpen(false); onDone?.(); };
  // Portaled to <body>: the header buttons restyle any `.btn--primary` inside the page header's actions.
  const dialog = open && parts.data ? createPortal(
    <Dialog title="Download the inventory?" onClose={close}
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={close}>Cancel</button>
        <button type="button" className="btn btn--primary" onClick={() => {
          const d = new Date();
          const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          download(`brickbot-stock-${stamp}.csv`, buildInventoryCsv(parts.data));
          toast({ message: `Downloaded ${plural(parts.data.length, 'part')}` });
          close();
        }}>Download</button>
      </>}>
      <p>Saves every part and its counts as a CSV file ({plural(parts.data.length, 'part')}, {plural(parts.data.reduce((s, p) => s + p.total, 0), 'piece')}). You can import it again later.</p>
    </Dialog>,
    document.body,
  ) : null;
  return { disabled: !parts.data, ask: () => { if (parts.data) setOpen(true); }, dialog };
}

/** The header action (Shipments, Parts on desktop). */
export function DownloadCsv() {
  const { disabled, ask, dialog } = useDownloadCsv();
  return (
    <>
      <button type="button" className="btn btn--ghost" disabled={disabled} onClick={ask}><Glyph name="download" />Download CSV</button>
      {dialog}
    </>
  );
}
