import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fileLeaf, mediaKind, mediaUrl } from '../../lib/data/media';
import { Icon } from '@brickbot/ui';

/** Only raster images and SVG open in the viewer; PDFs and videos keep their own behaviour. */
export const canView = (key: string | null | undefined): key is string => {
  if (!key) return false;
  const k = mediaKind(key);
  return k === 'image' || k === 'svg';
};

/**
 * A large preview of one library image: the full picture, its file name, a link to open it in a tab. Escape, the close
 * button or a click outside closes it, and focus goes back to what opened it. It sits above any dialog and keeps its
 * keys to itself, so Escape closes only the viewer.
 */
export function ImageViewer({ value, onClose }: { value: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [broken, setBroken] = useState(false);
  const src = mediaUrl(value, 1600); // the 2560 variant loads too slowly for a quick look
  const name = fileLeaf(value);

  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => {
      const el = from.current;
      if (el && document.contains(el)) el.focus();
    };
  }, []);

  const key = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? []);
    if (!f.length) return;
    const a = document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };

  return createPortal(
    <div className="iv__scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={key}>
      <div className="iv" role="dialog" aria-modal="true" aria-label={`Preview of ${name}`} ref={box}>
        <div className="iv__bar">
          <p className="iv__name">{name}</p>
          <a className="iconbtn" href={src} target="_blank" rel="noreferrer" aria-label={`Open ${name} in a new tab`}><Icon name="external" /></a>
          <button ref={close} type="button" className="iconbtn" aria-label="Close preview" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="iv__stage" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          {broken ? <p className="iv__broken">This image can’t be shown.</p> : <img src={src} alt="" onError={() => setBroken(true)} />}
        </div>
      </div>
    </div>,
    document.body,
  );
}
