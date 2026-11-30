import { useRemoteChangedAt } from '../lib/data/remote';
import type { Part } from '../lib/data';
import { AppLink } from './AppLink';
import { StatusBar, describeBuckets } from './bits';

/** One part in the list: name, total, [SHELF] TYPE, and the segmented bar. The whole row is the link that opens the part. */
export function PartRow({ part, href, current }: { part: Part; href: string; current: boolean }) {
  const at = useRemoteChangedAt(part.id);
  const flash = at > 0 && Date.now() - at < 2500;
  return (
    <li>
      <AppLink
        href={href} className="prow" aria-current={current ? 'page' : undefined}
        aria-label={`${part.name}, ${part.location ? `shelf ${part.location}, ` : ''}${describeBuckets(part.total, part.buckets)}`}
      >
        <span className="prow__name">{part.name}</span>
        <span key={flash ? at : 0} className={`prow__tot tnum${flash ? ' prow__tot--flash' : ''}`} aria-hidden="true">{part.total}</span>
        <span className="prow__meta" aria-hidden="true">
          {part.location && <span className="shelf"><small>Shelf</small><b>{part.location}</b></span>}
          <span className="prow__type">{part.typeName ?? 'No type'}</span>
        </span>
        <StatusBar buckets={part.buckets} total={part.total} />
      </AppLink>
    </li>
  );
}
