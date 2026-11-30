import { buildInventoryCsv, download } from '../lib/csv';
import { useParts } from '../lib/data/hooks';
import { Glyph } from '../lib/icons';
import { useToast } from '../lib/toast';

/** Saves the whole inventory as CSV, built in the browser (the free-tier backup); one line per bucket, same shape the importer reads. */
export function useDownloadCsv() {
  const parts = useParts();
  const toast = useToast();
  return {
    disabled: !parts.data,
    run: () => {
      if (!parts.data) return;
      const d = new Date();
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      download(`brickbot-stock-${stamp}.csv`, buildInventoryCsv(parts.data));
      toast({ message: `Downloaded ${parts.data.length} ${parts.data.length === 1 ? 'part' : 'parts'}` });
    },
  };
}

/** The header action (Shipments, Parts on desktop). */
export function DownloadCsv() {
  const { disabled, run } = useDownloadCsv();
  return <button type="button" className="btn btn--ghost" disabled={disabled} onClick={run}><Glyph name="download" />Download CSV</button>;
}
