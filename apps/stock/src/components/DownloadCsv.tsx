import { Glyph } from '../lib/icons';
import { buildInventoryCsv, download } from '../lib/csv';
import { useParts } from '../lib/data/hooks';
import { useToast } from '../lib/toast';

/** "Download CSV": the whole inventory, one line per bucket, built in the browser (the free-tier backup). Reads like the importer's own file. */
export function DownloadCsv() {
  const parts = useParts();
  const toast = useToast();
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return (
    <button
      type="button" className="btn btn--ghost" disabled={!parts.data}
      onClick={() => {
        if (!parts.data) return;
        download(`brickbot-stock-${stamp}.csv`, buildInventoryCsv(parts.data));
        toast({ message: `Downloaded ${parts.data.length} ${parts.data.length === 1 ? 'part' : 'parts'}` });
      }}
    >
      <Glyph name="download" />Download CSV
    </button>
  );
}
