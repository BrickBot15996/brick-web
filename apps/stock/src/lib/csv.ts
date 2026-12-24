import { STATUS_LABEL } from './data';
import type { ImportRow, Part, Status } from './data';

/**
 * CSV in and out. The reader follows the old app's importer (quoted fields with "" escapes, CRLF/CR/LF, a BOM, header names in
 * any case, blank lines skipped) and checks every row the way the `stock_import` RPC does, so a file that passes here is accepted
 * there. Row numbers count the header as row 1 and skip blank lines, exactly like the server's `Row N:` errors.
 */

/** Splits CSV text into rows of cells. Rows with only empty cells are dropped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (c === '"' && quoted && next === '"') { value += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { row.push(value); value = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && next === '\n') i++;
      row.push(value); rows.push(row); row = []; value = '';
    } else value += c;
  }
  if (value || row.length > 0) { row.push(value); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export interface ParsedRow extends ImportRow {
  /** The row's number in the file, header = 1. */
  n: number;
  /** What is wrong with it, written for people; absent when the row is fine. */
  error?: string;
}
export interface ParsedImport {
  /** The file as a whole can't be imported (no rows, or no NAME / QTY column). */
  fileError?: string;
  rows: ParsedRow[];
}

const STATUS_OK = ['', 'AVAILABLE', 'IN_USE', 'BROKEN', 'IN_SHIPMENT'];
const normStatus = (s: string) => s.trim().toUpperCase().replace(/[ -]+/g, '_');

export function parseImport(text: string): ParsedImport {
  const all = parseCsv(text.replace(/^﻿/, ''));
  if (all.length === 0) return { rows: [], fileError: 'That file is empty.' };
  const headers = all[0].map((h) => h.replace(/^﻿/, '').trim().toUpperCase());
  const col = (name: string) => headers.indexOf(name);
  const [cName, cQty, cTag, cStatus] = [col('NAME'), col('QTY'), col('TAG'), col('STATUS')];
  const cShelf = col('SHELF') !== -1 ? col('SHELF') : col('LOCATION');
  if (cName === -1 || cQty === -1) return { rows: [], fileError: `This file has no ${cName === -1 && cQty === -1 ? 'NAME or QTY column' : cName === -1 ? 'NAME column' : 'QTY column'}. Add it to the first line and try again.` };
  if (all.length === 1) return { rows: [], fileError: 'That file has a header but no parts.' };
  const rows = all.slice(1).map((v, i): ParsedRow => {
    const r: ParsedRow = {
      n: i + 2,
      name: (v[cName] ?? '').trim(),
      quantity: (v[cQty] ?? '').trim(),
      tag: cTag === -1 ? '' : (v[cTag] ?? '').trim(),
      status: cStatus === -1 ? '' : (v[cStatus] ?? '').trim(),
      location: cShelf === -1 ? '' : (v[cShelf] ?? '').trim(),
    };
    const wrong: string[] = [];
    if (!r.name) wrong.push('NAME is missing');
    if (!/^[0-9]{1,9}$/.test(r.quantity)) wrong.push('QTY must be a whole number, 0 or more');
    if (!STATUS_OK.includes(normStatus(r.status))) wrong.push(`Unknown status “${r.status}”. Use Available, In use, Broken or In shipment`);
    if (wrong.length) r.error = wrong.join('. ');
    return r;
  });
  return { rows };
}

/** The status a CSV cell means, as the database enum. */
export const statusOf = (s: string): Status => (normStatus(s).toLowerCase() || 'available') as Status;
export const statusWord = (s: string): string => STATUS_LABEL[statusOf(s)];

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * The whole inventory as CSV: NAME, QTY, TAG, Status, Shelf, one line per non-zero bucket (a part with no pieces gets one line
 * with QTY 0, so it survives). The importer reads all five columns back (Shelf may also be called Location), so this file
 * round-trips.
 */
export function buildInventoryCsv(parts: Part[]): string {
  const lines = ['NAME,QTY,TAG,Status,Shelf'];
  const sorted = [...parts].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  for (const p of sorted) {
    const buckets = p.buckets.filter((b) => b.quantity > 0);
    if (buckets.length === 0) lines.push([p.name, 0, p.typeName ?? '', 'AVAILABLE', p.location ?? ''].map(cell).join(','));
    for (const b of buckets) lines.push([p.name, b.quantity, p.typeName ?? '', b.status.toUpperCase(), p.location ?? ''].map(cell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

/**
 * A sample order for the Shipments page: every column the importer reads, with a mix of statuses, a shelf on some rows and a
 * blank TAG (which becomes Misc). Imports cleanly as it stands, so it doubles as a template.
 */
export const EXAMPLE_CSV = [
  'NAME,QTY,TAG,Status,Shelf',
  'Servo motor 5-turn,4,Motors,IN_SHIPMENT,A2',
  'Gobilda Strafer chassis kit,1,Chassis,IN_SHIPMENT,B1',
  'M4 x 10 mm screws,200,Fasteners,AVAILABLE,C3',
  '104 mm mecanum wheel,4,Wheels,AVAILABLE,B2',
  'REV Control Hub,1,Electronics,IN_SHIPMENT,A1',
  'Zip ties,100,,AVAILABLE,',
].join('\r\n') + '\r\n';

/** Saves text as a file in the browser (no server involved). */
export function download(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
