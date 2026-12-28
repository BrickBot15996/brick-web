import { markPicked } from '../../lib/data/alt';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FileKind } from '../../lib/cdn';
import { fileLeaf, folderOf, useMediaFiles } from '../../lib/data/media';
import { acceptedWords, useUploader } from '../../lib/data/media-upload';
import { useSeasons } from '../../lib/data/hooks';
import { ancestors, buildTree, seasonFolders } from '../../modules/media/folders';
import { FilePreview } from './FilePreview';
import { FolderTree } from './FolderTree';
import { canView, ImageViewer } from './ImageViewer';
import { Dialog, Icon } from '@brickbot/ui';
import { UploadQueue, UploadZone } from './UploadZone';

type Common = {
  /** Folders the section suggests; the first is where the picker opens. The whole library can still be browsed. */
  prefixes: string[];
  /** Only these kinds of file; undefined lists everything. */
  kinds?: FileKind[];
  current: string | null;
  tile: 'light' | 'dark';
  onClose: () => void;
};
export type MediaPickerProps = Common & (
  | { multiple?: false; onPick: (key: string) => void }
  | { multiple: true; onPick: (keys: string[]) => void }
);

const openFor = (path: string) => new Set(ancestors(path));
const ALL = '*';
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Pick a file from anywhere in the media library, or several with `multiple`. A folder tree browses the whole
 * library, searches it by file name, and opens on the first suggested folder that has files. Files uploaded here go into the folder being shown (raster
 * images are resized to WebP variants in the browser) and are selected when done.
 */
export function MediaPicker(props: MediaPickerProps) {
  const { prefixes, kinds, current, tile, onClose } = props;
  const multiple = props.multiple === true;
  const files = useMediaFiles([''], kinds);
  const suggested = prefixes.map((p) => (p && !p.endsWith('/') ? `${p}/` : p)).filter(Boolean);
  const all = files.data ?? [];
  // Where it opens: the current file's folder, else the first suggested folder that has files, else everything.
  const start = (current && folderOf(current)) || (files.isSuccess ? suggested.find((p) => all.some((f) => folderOf(f.key) === p)) ?? ALL : suggested[0] ?? ALL);
  const [picked, setFolder] = useState<string | null>(null);
  const folder = picked ?? start;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string> | null>(null);
  const opened = open ?? openFor(folder === ALL ? suggested[0] ?? '' : folder);
  const [chosen, setChosen] = useState<string[]>(current ? [current] : []);
  const [viewing, setViewing] = useState<string | null>(null);
  const seasons = useSeasons().data;
  const tree = useMemo(() => buildTree(all, [...seasonFolders(seasons), ...suggested]), [all, seasons, suggested.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = norm(query.trim());
  // A search looks through the whole library; "All files" is newest first.
  const shown = useMemo(() => q ? all.filter((f) => norm(fileLeaf(f.key)).includes(q))
    : folder === ALL ? [...all].sort((a, b) => (b.uploadedAt ?? '').localeCompare(a.uploadedAt ?? ''))
    : all.filter((f) => folderOf(f.key) === folder).sort((a, b) => fileLeaf(a.key).localeCompare(fileLeaf(b.key))), [all, folder, q]);
  const where = folder === ALL ? 'All files' : folder.replace(/\/$/, '');
  const target = folder === ALL ? suggested[0] ?? 'brand/' : folder;
  const into = target.replace(/\/$/, '');

  const up = useUploader({
    folder: target, allow: kinds,
    onDone: (f) => setChosen((c) => (multiple ? (c.includes(f.key) ? c : [...c, f.key]) : [f.key])),
  });
  const toggleOpen = (p: string) => { const n = new Set(opened); if (n.has(p)) n.delete(p); else n.add(p); setOpen(n); };
  const go = (p: string) => { setFolder(p); setQuery(''); if (p !== ALL) setOpen(new Set([...opened, ...openFor(p)])); };
  const toggleKey = (k: string) => setChosen((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  const confirm = (keys: string[]) => {
    markPicked(keys);
    if (props.multiple) props.onPick(keys);
    else if (keys[0]) props.onPick(keys[0]);
  };

  const noun = kinds && kinds.every((k) => k === 'image' || k === 'svg') ? 'photo' : 'file';
  const n = chosen.length;
  const useLabel = !multiple ? 'Use this file' : n ? `Use ${n} ${noun}${n === 1 ? '' : 's'}` : `Use selected ${noun}s`;
  const empty = files.isSuccess && shown.length === 0;

  return (
    <>
      {createPortal(<Dialog
        wide
        title="Choose from media library"
        onClose={onClose}
        initialFocus=".mp__railtoggle, .mp__fold[aria-current='true']"
        actions={
          <>
            <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn--primary" disabled={!n || up.busy} onClick={() => confirm(chosen)}>{useLabel}</button>
          </>
        }
      >
        <div className="mp__layout">
          <FolderTree roots={tree} open={opened} onToggle={toggleOpen} selected={folder} onSelect={go} all={all.length} />
          <div className="mp__main">
            <div className="lp__search">
              <Icon name="search" />
              <input type="search" className="input input--search" aria-label="Search all files by name" placeholder="Search all files by name" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <p className="dlg__note mp__where" role="status">{q ? <><span className="tnum">{shown.length}</span> found.</> : <><b>{where}</b>.{kinds && <> You can pick {acceptedWords(kinds)}.</>}</>}{multiple && n > 0 && <> <span className="tnum">{n}</span> selected.</>}</p>
            <UploadZone
              kinds={kinds}
              onFiles={(f) => up.add(f)}
              buttonLabel="Upload new"
              hint={<>Goes into <b>{into}</b>. Pick several files at once if you like. {into.startsWith('brand') ? 'PNGs are kept as they are.' : 'Images are resized to WebP in your browser first.'}</>}
            />
            <UploadQueue items={up.items} onRetry={up.retry} onDismiss={up.dismiss} />
            {files.isPending && <div className="mp__grid" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton mp__skel" />)}</div>}
            {files.isError && <p className="notice" role="alert">Couldn’t load the files. <button type="button" className="link" onClick={() => void files.refetch()}>Try again</button></p>}
            {empty && <p className="empty">{q ? 'No file has that name. Try part of it.' : `Nothing in ${where} yet. Upload above, or pick another folder.`}</p>}
            {files.isSuccess && shown.length > 0 && (
              <fieldset className="mp">
                <legend className="sr-only">Files in {where}</legend>
                <div className="mp__grid">
                  {shown.map(({ key: k }) => (
                    <div key={k} className="mp__cell">
                      <label className="mp__opt">
                        <input
                          type={multiple ? 'checkbox' : 'radio'} name="media" className="sr-only"
                          checked={chosen.includes(k)}
                          onChange={() => (multiple ? toggleKey(k) : setChosen([k]))}
                          onDoubleClick={multiple ? undefined : () => confirm([k])}
                        />
                        <span className={`mp__tile mp__tile--${tile}`}><FilePreview value={k} tile={tile} /></span>
                        <span className="mp__name">{fileLeaf(k)}</span>
                      </label>
                      {canView(k) && (
                        <button type="button" className="iconbtn mp__zoom" aria-label={`View ${fileLeaf(k)} larger`} onClick={() => setViewing(k)}><Icon name="zoom" /></button>
                      )}
                    </div>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        </div>
      </Dialog>, document.body)}
      {viewing && <ImageViewer value={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
