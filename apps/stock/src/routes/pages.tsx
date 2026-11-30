import { Icon } from '@brickbot/ui';
import { AppLink } from '../components/AppLink';
import { PageHeader } from '../components/PageHeader';

/** Placeholder for a screen that is still to come (Shipments, Types, History). Replace the body, keep the route. */
function Soon({ title, line }: { title: string; line: string }) {
  return (
    <>
      <PageHeader />
      <div className="ed-empty">
        <p className="ed-empty__t">{title}</p>
        <p>{line}</p>
        <AppLink href="/" className="link ed-empty__back"><Icon name="arrow" className="i flip" />Back to Parts</AppLink>
      </div>
    </>
  );
}

export const Shipments = () => <Soon title="Shipments" line="Imported CSV batches will live here: set a whole delivery to Available at once." />;
export const Types = () => <Soon title="Types" line="Create and remove part types here." />;
export const History = () => <Soon title="History" line="Who changed what, newest first." />;

export function NotFound() {
  return (
    <div className="ed-empty">
      <p className="ed-empty__t">Page not found</p>
      <p>That address doesn’t lead anywhere in Stock.</p>
      <AppLink href="/" className="link ed-empty__back"><Icon name="arrow" className="i flip" />Back to Parts</AppLink>
    </div>
  );
}
