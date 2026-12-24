import { useId, useMemo, useRef, useState } from 'react';
import { Dialog, FieldShell, Icon } from '@brickbot/ui';
import { parseImport, statusWord } from '../lib/csv';
import { ExampleCsv } from './ExampleCsv';
import type { ParsedRow } from '../lib/csv';
import { useImportShipment, useTypes } from '../lib/data/hooks';
import { useToast } from '../lib/toast';

const MAX_BYTES = 1_000_000;
const SHOWN = 6;
const ERRORS_SHOWN = 6;

const defaultLabel = () => `Shipment ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Import CSV: pick a file, name the shipment, check the preview, import. Parsing and the row checks run in the browser with
 * the same rules as the server, so "Import" only enables when the file will be accepted; a server rejection (`Row N: …`)
 * is pinned to its row the same way.
 */
export function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: (batchId: string) => void }) {
  const uid = useId();
  const toast = useToast();
  const pick = useRef<HTMLInputElement>(null);
  const imp = useImportShipment();
  const types = useTypes().data ?? [];
  const [label, setLabel] = useState(defaultLabel);
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [parsed, setParsed] = useState<{ fileError?: string; rows: ParsedRow[] } | null>(null);
  const [over, setOver] = useState(false);
  const [server, setServer] = useState<{ row?: number; message: string } | null>(null);

  async function take(f: File | undefined) {
    if (!f) return;
    setServer(null);
    setFile({ name: f.name, size: f.size });
    if (f.size > MAX_BYTES) { setParsed({ rows: [], fileError: 'That file is over 1 MB. A parts list should be far smaller; check that it is a CSV.' }); return; }
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') { setParsed({ rows: [], fileError: 'That is not a .csv file. In your spreadsheet, choose File → Download → CSV.' }); return; }
    setParsed(parseImport(await f.text()));
  }

  const rows = useMemo(() => (parsed?.rows ?? []).map((r) => (server?.row === r.n && !r.error ? { ...r, error: server.message } : r)), [parsed, server]);
  const bad = rows.filter((r) => r.error);
  const knownTypes = useMemo(() => new Set(types.map((t) => t.name.toLowerCase())), [types]);
  const newTypes = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) { const t = (r.tag || 'Misc').toLowerCase(); if (!knownTypes.has(t)) s.add(t); }
    return s.size;
  }, [rows, knownTypes]);
  // The first rows, then any invalid row further down, so a problem never hides below the fold.
  const shown = useMemo(() => {
    const head = rows.slice(0, SHOWN);
    const rest = rows.slice(SHOWN).filter((r) => r.error).slice(0, ERRORS_SHOWN);
    return [...head, ...rest];
  }, [rows]);
  const hidden = rows.length - shown.length;
  const ready = !!parsed && !parsed.fileError && rows.length > 0 && bad.length === 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || imp.isPending) return;
    setServer(null);
    try {
      const r = await imp.mutateAsync({ label: label.trim(), rows: rows.map(({ name, quantity, tag, status, location }) => ({ name, quantity, tag, status, location })) });
      toast({ message: `Imported ${plural(r.imported, 'part')} as ${label.trim() || 'a new shipment'}` });
      onClose();
      onDone(r.batchId);
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Something went wrong. Try again.';
      const hit = /^Row (\d+): (.*)$/.exec(m);
      setServer(hit ? { row: Number(hit[1]), message: hit[2] } : { message: m });
    }
  }

  return (
    <Dialog title="Import CSV" wide onClose={onClose}
      actions={<>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form={`${uid}-form`} className="btn btn--primary" disabled={!ready || imp.isPending}>{imp.isPending ? 'Importing…' : 'Import'}</button>
      </>}>
      <form id={`${uid}-form`} className="pform imp" data-sheet onSubmit={submit} noValidate>
        <FieldShell id={`${uid}-label`} label="Label">
          <input id={`${uid}-label`} className="input" value={label} maxLength={80} autoComplete="off" onChange={(e) => setLabel(e.target.value)} />
        </FieldShell>

        <div
          className="csvz" data-over={over || undefined} data-has={file ? '' : undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
          onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
        >
          <span className="csvz__ico" aria-hidden="true"><Icon name="file" /></span>
          <div className="csvz__text">
            <p className="csvz__t">{file ? file.name : over ? 'Drop the file' : 'Drag a .csv file here'}</p>
            <p className="csvz__hint">Needs NAME and QTY columns. TAG (the type), Status and SHELF (or LOCATION) are optional. A part with no TAG goes under the type Misc, which is added if there isn’t one.</p>
            {!file && <p className="csvz__hint"><ExampleCsv /></p>}
          </div>
          <input ref={pick} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => pick.current?.click()}>{file ? 'Choose another' : 'Choose file'}</button>
        </div>

        {parsed?.fileError && <p className="field__error" role="alert">{parsed.fileError}</p>}

        {parsed && !parsed.fileError && (
          <>
            <p className="imp__sum" role="status">
              <b>{plural(rows.length, 'row')}</b>
              {newTypes > 0 && <> · {plural(newTypes, 'new type')}</>}
              {bad.length > 0 ? <> · <span className="imp__bad">{plural(bad.length, 'error')}</span></> : null}
            </p>
            <div className="imp__tbl" tabIndex={0} role="region" aria-label="Preview of the first rows">
              <table className="imp__t">
                <thead><tr><th scope="col">Row</th><th scope="col">Name</th><th scope="col" className="imp__num">Qty</th><th scope="col">Type</th><th scope="col">Shelf</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.n} data-bad={r.error ? '' : undefined}>
                      <td className="imp__n tnum">{r.n}</td>
                      <td className="imp__name">{r.name || <i>missing</i>}{r.error && <span className="imp__err" role="alert">{r.error}</span>}</td>
                      <td className="imp__num tnum">{r.quantity || <i>missing</i>}</td>
                      <td>{r.tag || 'Misc'}</td>
                      <td>{r.location || <i>none</i>}</td>
                      <td>{r.error && /unknown status/i.test(r.error) ? r.status : statusWord(r.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hidden > 0 && <p className="dlg__note">…and {plural(hidden, 'more row')}{bad.length ? ' without errors' : ''}.</p>}
          </>
        )}
        {server && !server.row && <p className="field__error" role="alert">{server.message}</p>}
        {server?.row != null && parsed && !rows.some((r) => r.n === server.row) && <p className="field__error" role="alert">Row {server.row}: {server.message}</p>}
      </form>
    </Dialog>
  );
}
