import { useState } from 'react';
import type { FolderNode } from '../../modules/media/folders';
import { visibleNodes } from '../../modules/media/folders';
import { Icon } from '@brickbot/ui';

const FOLDER = 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z';
const CHEVRON = 'm9 6 6 6-6 6';

/**
 * The media library's folder tree as a picker control: a rail on wide screens, a button that opens the tree on narrow
 * ones. Same rows as the Media library page. `selected` is a folder path such as "seasons/decode/".
 */
export function FolderTree({ roots, open, onToggle, selected, onSelect }: {
  roots: FolderNode[]; open: Set<string>; onToggle: (path: string) => void; selected: string; onSelect: (path: string) => void;
}) {
  const [shown, setShown] = useState(false);
  const rows = visibleNodes(roots, open);
  return (
    <nav className="mp__rail" aria-label="Folders" data-open={shown || undefined}>
      <button type="button" className="mp__railtoggle input" aria-expanded={shown} onClick={() => setShown((v) => !v)}>
        <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg><span>{selected.replace(/\/$/, '') || 'Folders'}</span><Icon name="down" />
      </button>
      <ul className="mp__tree">
        {rows.map((n) => (
          <li key={n.path} style={{ ['--depth' as string]: n.depth }}>
            <div className="mp__frow">
              {n.children.length > 0
                ? <button type="button" className="mp__chev" aria-expanded={open.has(n.path)} aria-label={`${open.has(n.path) ? 'Collapse' : 'Expand'} ${n.name}`} onClick={() => onToggle(n.path)}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={CHEVRON} /></svg></button>
                : <span className="mp__chev" aria-hidden="true" />}
              <button type="button" className="mp__fold" aria-current={selected === n.path ? 'true' : undefined} onClick={() => { onSelect(n.path); setShown(false); }}>
                <span className="mp__fname">{n.name}</span><span className="mp__fcount tnum" data-zero={n.count === 0 || undefined}>{n.count}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </nav>
  );
}
