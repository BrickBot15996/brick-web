import { EXAMPLE_CSV, download } from '../lib/csv';
import { Glyph } from '../lib/icons';

/** Saves a sample order file, so nobody has to guess the columns the importer needs. */
export function ExampleCsv({ className = 'link' }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => download('brickbot-stock-example.csv', EXAMPLE_CSV)}>
      <Glyph name="download" />Download an example CSV
    </button>
  );
}
