import { useState } from 'react';
import type { FolderNode } from '../../modules/media/folders';
import { folderTrail, visibleNodes } from '../../modules/media/folders';
import { Icon } from '@brickbot/ui';

const FOLDER = 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z';
const CHEVRON = 'm9 6 6 6-6 6';

/**
 * The media library's folder tree as a picker control: a rail on wide screens, a button that opens the tree on narrow
 * ones. Same rows as the Media library page. `selected` is a folder path such as "seasons/decode/".
 */
export function FolderTree({ roots, open, onToggle, selected, onSelect, all }: {
  roots: FolderNode[]; open: Set<string>; onToggle: (path: string) => void; selected: string; onSelect: (path: string) => void;
  /** Adds an "All files" entry (path '*') at the top, with this count. */
  all: number;
}) {
  const [shown, setShown] = useState(false);
  const rows = visibleNodes(roots, open);
  return (
    <nav className="mp__rail" aria-label="Folders" data-open={shown || undefined}>
      <button type="button" className="mp__railtoggle input" aria-expanded={shown} onClick={() => setShown((v) => !v)}>
        <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg><span>{selected === '*' ? 'All files' : (selected ? folderTrail(selected) : 'Folders')}</span><Icon name="down" />
      </button>
      <ul className="mp__tree">
        <li>
          <div className="mp__frow">
            <span className="mp__chev" aria-hidden="true" />
            <button type="button" className="mp__fold" aria-current={selected === '*' ? 'true' : undefined} onClick={() => { onSelect('*'); setShown(false); }}>
              <span className="mp__fname">All files</span><span className="mp__fcount tnum">{all}</span>
            </button>
          </div>
        </li>
        {rows.map((n) => (
          <li key={n.path} style={{ ['--depth' as string]: n.depth }}>
            <div className="mp__frow">
              {n.children.length > 0
                ? <button type="button" className="mp__chev" aria-expanded={open.has(n.path)} aria-label={`${open.has(n.path) ? 'Collapse' : 'Expand'} ${n.label}`} onClick={() => onToggle(n.path)}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={CHEVRON} /></svg></button>
                : <span className="mp__chev" aria-hidden="true" />}
              <button type="button" className="mp__fold" aria-current={selected === n.path ? 'true' : undefined} onClick={() => { onSelect(n.path); setShown(false); }}>
                <span className="mp__fname">{n.label}</span><span className="mp__fcount tnum" data-zero={n.count === 0 || undefined}>{n.count}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </nav>
  );
}
