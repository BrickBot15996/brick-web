import { useMemo } from 'react';
import { cdn } from '../../lib/cdn';
import { mediaUrl } from '../../lib/data/media';
import type { FormApi } from '../../lib/form';
import { icons } from './icons';
import type { LinktreeForm } from './LinktreeScreen';
import { cardStatus, displayOf, endLabel, todayKey } from './status';

/**
 * The links page as a phone shows it, drawn from the form's live values: black ground, the yellow logo and wordmark
 * (with the §12 optical nudge for a centred wordmark), the team lines, the social icons in the chosen order,
 * and the cards that are visible today (highlighted first). It is apps/links/src/pages/index.astro and links.css at a
 * phone's width (390px), scaled down to fit the frame, with the same classes ported under the lt- prefix. Keep it in
 * step with those two files.
 */
export function PhonePreview({ form }: { form: FormApi<LinktreeForm> }) {
  const { cards, order } = form.values;
  const today = todayKey();
  const shown = useMemo(() => cards.filter((c) => c.title.trim() && cardStatus(c, today) === 'visible'), [cards, today]);
  const ordered = [...shown].sort((a, b) => Number(b.highlighted) - Number(a.highlighted));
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
            <div className="lt-body">
              <div className="lt-head">
                <span className="lt-head__mark" style={{ ['--m' as string]: `url(${cdn('brand/logo.svg')})` }} role="img" aria-label="BrickBot logo" />
                <span className="lt-head__word" style={{ ['--m' as string]: `url(${cdn('brand/wordmark.svg')})` }} role="img" aria-label="BrickBot" />
                <p className="lt-head__team">FTC Team 15996</p>
                <p className="lt-head__line">Robotics team of “Unirea” National College, Focșani</p>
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
              </div>
              {ordered.length > 0 && (
                <ul className="lt-links" aria-label="Links">
                  {ordered.map((c) => {
                    const photo = c.highlighted && c.image;
                    const chip = c.highlighted && c.end ? <span className="lt-chip">{`Until ${endLabel(c.end)}`}</span> : null;
                    return (
                      <li key={c.k} className={c.highlighted ? 'lt-card lt-card--pin' : 'lt-card'}>
                        {photo && (
                          <span className="lt-card__photo">
                            <img src={mediaUrl(photo, 960)} alt="" style={c.position ? { objectPosition: c.position } : undefined} />
                            {chip}
                          </span>
                        )}
                        <span className="lt-card__row">
                          <span className="lt-card__icon" aria-hidden="true">
                            {c.icon && <img key={c.icon} src={mediaUrl(c.icon)} alt="" crossOrigin="anonymous" style={{ ['--icon' as string]: `url("${mediaUrl(c.icon)}")` }} onError={(e) => { e.currentTarget.hidden = true; }} />}
                            <svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
                          </span>
                          <span className="lt-card__text">
                            {!photo && chip}
                            <span className="lt-card__title">{c.title}</span>
                            {c.highlighted && c.note && <span className="lt-card__note">{c.note}</span>}
                            <span className="lt-card__address">{displayOf(c)}</span>
                          </span>
                          <svg className="lt-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <p className="lt-foot">BrickBot © {year}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
