import { Icon } from '@brickbot/ui';
import { AppLink } from '../components/AppLink';

export function NotFound() {
  return (
    <div className="ed-empty">
      <p className="ed-empty__t">Page not found</p>
      <p>That address doesn’t lead anywhere in Stock.</p>
      <AppLink href="/" className="link ed-empty__back"><Icon name="arrow" className="i flip" />Back to Parts</AppLink>
    </div>
  );
}
