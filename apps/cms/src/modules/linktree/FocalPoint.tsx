import { useRef } from 'react';
import { getPath, useForm } from '../../lib/form';
import { mediaUrl } from '../../lib/data/media';
import { fid } from '../../components/edit/field-base';
import { parsePosition } from './status';

/**
 * Sets which part of the backing photo stays in view when the card crops it (CSS object-position). The thumbnail is cropped
 * like a card, so what you see is what the page shows. Click or drag, or use the arrow keys (Shift for bigger steps).
 */
export function FocalPoint({ name, image }: { name: string; image: string }) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const [x, y] = parsePosition(value);
  const box = useRef<HTMLDivElement>(null);
  const set = (nx: number, ny: number) => form.set(name, `${Math.round(Math.min(100, Math.max(0, nx)))}% ${Math.round(Math.min(100, Math.max(0, ny)))}%`);
  const fromPointer = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (r) set(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = d[e.key];
    if (m) { e.preventDefault(); set(x + m[0], y + m[1]); }
    else if (e.key === 'Home') { e.preventDefault(); form.set(name, ''); }
  };
  return (
    <div className="field lt-focal" role="group" aria-labelledby={`${id}-label`}>
      <span className="field__label" id={`${id}-label`}>Image focus<span className="field__opt"> Optional</span></span>
      <div
        ref={box} id={id} className="lt-focal__box" role="slider" tabIndex={0} aria-describedby={`${id}-hint`}
        aria-label="Image focus" aria-valuemin={0} aria-valuemax={100} aria-valuenow={x} aria-valuetext={`${x}% across, ${y}% down`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e); }}
        onKeyDown={onKey}
      >
        <img src={mediaUrl(image, 960)} alt="" draggable={false} style={{ objectPosition: `${x}% ${y}%` }} />
        <span className="lt-focal__dot" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true" />
      </div>
      <p className="field__hint" id={`${id}-hint`}>Drag the dot, or use the arrow keys, to choose the part of the photo that stays in view. Now {x}% across, {y}% down.</p>
    </div>
  );
}
