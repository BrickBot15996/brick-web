import { useMemo } from 'react';
import { cdn } from '../../lib/cdn';
import { mediaUrl } from '../../lib/data/media';
import type { FormApi } from '../../lib/form';
import { icons } from './icons';
import type { LinktreeForm } from './LinktreeScreen';
import { cardStatus, endLabel, todayKey } from './status';

/** The arrow of apps/links (same path). */
function Arrow({ className }: { className: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

/**
 * The links page as a phone shows it, drawn from the form's live values: black ground, the yellow logo and wordmark
 * (with the §12 optical nudge for a centred wordmark), the social icons in the chosen order, and the cards that are
 * visible today. It is apps/links/src/pages/index.astro and links.css at a phone's width (390px), scaled down to fit the frame, with the
 * same classes ported under the lt- prefix. Keep it in step with those two files.
 */
export function PhonePreview({ form }: { form: FormApi<LinktreeForm> }) {
  const { cards, order } = form.values;
  const today = todayKey();
  const shown = useMemo(() => cards.filter((c) => c.title.trim() && cardStatus(c, today) === 'visible'), [cards, today]);
  const pins = shown.filter((c) => c.highlighted);
  const rows = shown.filter((c) => !c.highlighted);
  const hidden = cards.filter((c) => cardStatus(c, today) !== 'visible').length;
  const year = new Date().getFullYear();

  return (
    <aside className="lt__side" aria-label="Preview of the links page">
      <div className="lt__cap">
        <h2 className="lt__capt">Live preview</h2>
        <p className="lt__capn">{hidden ? `${hidden} ${hidden === 1 ? 'card is' : 'cards are'} hidden by dates today.` : 'As visitors see it today.'}</p>
      </div>
      <div className="lt-phone">
        <div className="lt-screen">
          <div className="lt-page">
            <div className="lt-head">
              <span className="lt-head__mark" style={{ ['--m' as string]: `url(${cdn('brand/logo.svg')})` }} role="img" aria-label="BrickBot logo" />
              <span className="lt-head__word" style={{ ['--m' as string]: `url(${cdn('brand/wordmark.svg')})` }} role="img" aria-label="BrickBot" />
            </div>
            <ul className="lt-socials" aria-label="Social icons">
              {/* The page's logo already links to the website, so the links page leaves the Website icon out. */}
              {order.filter((n) => n !== 'website').map((n) => {
                const ic = icons[n];
                if (!ic) return null;
                return (
                  <li key={n} className="lt-ico">
                    <svg viewBox={ic.vb} aria-hidden="true" fill={ic.stroke ? 'none' : 'currentColor'} stroke={ic.stroke ? 'currentColor' : undefined} strokeWidth={ic.stroke ? 2 : undefined} strokeLinecap="round" strokeLinejoin="round"><path d={ic.d} /></svg>
                  </li>
                );
              })}
            </ul>
            {shown.length === 0 && <p className="lt-empty">No cards are visible today.</p>}
            {pins.length > 0 && (
              <ul className="lt-pins" aria-label="Featured">
                {pins.map((c) => (
                  <li key={c.k} className="lt-pin">
                    {c.image && <img className="lt-pin__img" src={mediaUrl(c.image, 960)} alt="" style={c.position ? { objectPosition: c.position } : undefined} />}
                    {c.end && <span className="lt-chip lt-pin__chip"><i aria-hidden="true" />{`Until ${endLabel(c.end)}`}</span>}
                    {c.note && <p className="lt-pin__s">{c.note}</p>}
                    <div className="lt-pin__row">
                      <p className="lt-pin__t">{c.title}</p>
                      <Arrow className="lt-arr lt-arr--pin" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {rows.length > 0 && (
              <ul className="lt-rows" aria-label="Links">
                {rows.map((c) => (
                  <li key={c.k} className="lt-row">
                    <span>{c.title}</span>
                    <Arrow className="lt-arr" />
                  </li>
                ))}
              </ul>
            )}
            <p className="lt-foot">BrickBot © {year}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
