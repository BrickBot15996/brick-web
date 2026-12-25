import { useRef, useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Dialog, Icon, useMedia } from '@brickbot/ui';
import { STATUSES, STATUS_LABEL } from '../lib/data';
import type { Part, Status } from '../lib/data';
import { MOVE_KEY, useEvents, useMovePart } from '../lib/data/hooks';
import { editedWhen, who } from '../lib/format';
import { Glyph } from '../lib/icons';
import { useToast } from '../lib/toast';
import { useShell } from '../lib/shell';
import { countsOf } from '../lib/useCountDraft';
import type { CountDraft, Counts } from '../lib/useCountDraft';
import { CountInput, StatusLamp, Stepper } from './bits';
import { DeletePartDialog, EditPartDialog, MoveDialog } from './PartDialogs';

/**
 * One part (the sheet on phones, the panel on desktop): the everyday moves at the top, then the four counts, then
 * "Correct the count" for a recount, which is the only thing here that changes the total.
 */
export function PartEditor({ part, variant, draft }: { part: Part; variant: 'sheet' | 'panel'; draft: CountDraft }) {
  const { session } = useShell();
  const last = useEvents({ partId: part.id, limit: 1 }).data?.[0];
  const [dialog, setDialog] = useState<null | 'move' | 'edit' | 'delete'>(null);
  const { correcting, dirty, error, saving } = draft;
  const toast = useToast();
  // A move still on its way, or an Undo of an earlier one, would make a recount stale under the member's hands.
  const moving = useIsMutating({ mutationKey: MOVE_KEY }) > 0;
  const recount = () => { toast(null); draft.start(); };

  const totalNow = STATUSES.reduce((s, x) => s + draft.counts[x], 0);
  const totalWas = STATUSES.reduce((s, x) => s + draft.base[x], 0);
  const sub = [`${part.total} total`, part.typeName, part.location ? `Shelf ${part.location}` : null].filter(Boolean).join(' · ');
  const Title = variant === 'panel' ? 'h1' : 'h2';

  return (
    <>
    <form className={`pe pe--${variant}`} onSubmit={(e) => { e.preventDefault(); void draft.save(); }} noValidate>
      <header className="pe__head">
        <Title className="pe__title">{part.name}</Title>
        <p className="pe__sub">{sub}</p>
        {last && <p className="pe__last">Last changed by <b>{who(last.actorEmail, session.email)}</b>{last.viaAi && ` via ${last.viaAi}`} · <span className="nowrap">{editedWhen(last.at)}</span></p>}
      </header>

      {!correcting && <QuickMoves part={part} />}

      {correcting ? (
        <>
          <p className="pe__note">Type what is really on the shelf. This changes the total.</p>
          <ul className="pe__rows" aria-label="Counts">
            {STATUSES.map((s) => {
              const label = STATUS_LABEL[s], value = draft.counts[s], was = draft.base[s];
              return (
                <li key={s} className="brow" data-changed={value !== was ? '' : undefined}>
                  <StatusLamp status={s} />
                  <span className="brow__lab">{label}{value !== was && <em>was {was}</em>}</span>
                  <CountInput value={value} onChange={(n) => draft.set(s, { to: n })} label={`${label} count`} />
                  <Stepper label={label} onMinus={() => draft.set(s, { delta: -1 })} onPlus={() => draft.set(s, { delta: 1 })} minusDisabled={value <= 0} />
                </li>
              );
            })}
          </ul>
          <p className="pe__total" role="status">{totalNow === totalWas ? `Total stays ${totalWas}` : `Total goes from ${totalWas} to ${totalNow}`}</p>
        </>
      ) : (
        <>
          <dl className="counts">
            {STATUSES.map((s) => (
              <div key={s} className="counts__c" data-zero={draft.base[s] === 0 ? '' : undefined}>
                <dt><StatusLamp status={s} />{STATUS_LABEL[s]}</dt>
                <dd className="tnum">{draft.base[s]}</dd>
              </div>
            ))}
          </dl>
          <div className="pe__acts">
            <button type="button" className="btn btn--ghost btn--sm" disabled={moving} onClick={recount}>Correct the count</button>
            <button type="button" className="btn btn--ghost btn--sm" disabled={part.total === 0} onClick={() => setDialog('move')}><Glyph name="move" />Other move</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDialog('edit')}><Icon name="blog" />Edit part</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDialog('delete')}><Icon name="trash" />Delete part</button>
          </div>
        </>
      )}

      {correcting && (
        <div className="sbar" data-state={saving ? 'busy' : dirty ? 'dirty' : 'clean'}>
          <div className="sbar__info">
            <span className="sbar__status">
              <span className={`led${dirty ? ' led--dirty' : ' led--idle'}`} aria-hidden="true" />
              {saving ? 'Saving…' : dirty ? 'Not saved' : 'No changes'}
            </span>
            {draft.stale && !error && <span className="sbar__gap"><Icon name="alert" />Someone else just changed this part.</span>}
            {error && <span className="sbar__err" role="alert"><Icon name="alert" />{error}</span>}
          </div>
          <div className="sbar__btns">
            <button type="button" className="btn btn--ghost btn--sm" onClick={draft.discard}>{dirty ? 'Discard' : 'Cancel'}</button>
            <button type="submit" className="btn btn--primary btn--sm" disabled={!dirty || saving}>Save</button>
          </div>
        </div>
      )}
    </form>
    {/* The dialogs hold forms of their own, so they sit beside this form, not inside it. */}
    {dialog === 'move' && <MoveDialog part={part} onClose={() => setDialog(null)} />}
    {dialog === 'edit' && <EditPartDialog part={part} onClose={() => setDialog(null)} />}
    {dialog === 'delete' && <DeletePartDialog part={part} onClose={() => setDialog(null)} />}
    </>
  );
}

/** Asked when something would leave a recount with unsaved changes. */
export function LeaveDialog({ name, draft }: { name: string; draft: CountDraft }) {
  const narrow = useMedia('(max-width: 520px)');
  const at = draft.leaving;
  if (!at) return null;
  const keep = <button type="button" className="btn btn--ghost" onClick={at.reset}>Keep editing</button>;
  const drop = <button type="button" className="btn btn--danger" onClick={() => { draft.discard(); at.proceed(); }}>Discard</button>;
  const save = <button type="button" className="btn btn--primary" disabled={draft.saving} onClick={() => void draft.save().then((ok) => (ok ? at.proceed() : at.reset()))}>{draft.saving ? 'Saving…' : 'Save'}</button>;
  return (
    // On a phone Save comes first, full width, over an even pair.
    <Dialog title="Save the new counts?" role="alertdialog" onClose={at.reset} actions={narrow ? <>{save}{drop}{keep}</> : <>{keep}{drop}{save}</>}>
      <p className="leave">You changed the counts of <b>{name}</b> and haven’t saved them.</p>
    </Dialog>
  );
}

interface Quick { verb: string; done: (n: number) => string; from: Status; to: Status }

/** Take, Return, Mark broken, Arrived: one tap moves the pieces, with Undo. Taps in a row add up into one Undo. */
function QuickMoves({ part }: { part: Part }) {
  const toast = useToast();
  const move = useMovePart();
  const [qty, setQty] = useState(1);
  /** Pieces on their way out of a count, so fast taps can't ask for more than there is. */
  const [out, setOut] = useState<Partial<Counts>>({});
  const run = useRef({ key: '', n: 0, at: 0 });
  const server = countsOf(part);
  const have = (s: Status) => Math.max(0, server[s] - (out[s] ?? 0));

  const moves: Quick[] = [
    { verb: 'Take', done: (n) => `Took ${n}`, from: 'available', to: 'in_use' },
    { verb: 'Return', done: (n) => `Returned ${n}`, from: 'in_use', to: 'available' },
    { verb: 'Mark broken', done: (n) => `Marked ${n} broken`, from: have('available') === 0 && have('in_use') > 0 ? 'in_use' : 'available', to: 'broken' },
    ...(server.in_shipment > 0 ? [{ verb: 'Arrived', done: (n: number) => `${n} arrived`, from: 'in_shipment', to: 'available' } as Quick] : []),
  ];
  const max = Math.max(1, ...moves.map((m) => have(m.from)));
  const q = Math.min(Math.max(1, qty), max);

  function go(m: Quick, n: number) {
    const bump = (by: number) => setOut((o) => ({ ...o, [m.from]: (o[m.from] ?? 0) + by }));
    bump(n);
    setQty(1);
    move.mutateAsync({ partId: part.id, fromStatus: m.from, quantity: n, toStatus: m.to, toType: null }).then(() => {
      const key = `${m.from}>${m.to}`, now = Date.now();
      const total = run.current.key === key && now - run.current.at < 15_000 ? run.current.n + n : n;
      run.current = { key, n: total, at: now };
      toast({
        message: `${m.done(total)} × ${part.name}`,
        action: {
          label: 'Undo',
          run: () => {
            run.current = { key: '', n: 0, at: 0 };
            void move.mutateAsync({ partId: part.id, fromStatus: m.to, quantity: total, toStatus: m.from, toType: null })
              .then(() => toast({ message: 'Undone' }), (e: Error) => toast({ message: e.message }));
          },
        },
      });
    }, (e: Error) => toast({ message: e.message })).finally(() => bump(-n));
  }

  return (
    <section className="quick" aria-label="Quick moves">
      <div className="quick__qty">
        <span className="quick__lab" aria-hidden="true">How many</span>
        <CountInput value={q} onChange={setQty} label="How many" max={max} />
        <Stepper label="piece to move" onMinus={() => setQty(q - 1)} onPlus={() => setQty(q + 1)} minusDisabled={q <= 1} plusDisabled={q >= max} />
      </div>
      <div className="quick__grid">
        {moves.map((m) => {
          const n = have(m.from);
          const word = STATUS_LABEL[m.from].toLowerCase();
          // The line under the verb says where the pieces come from, or why the button is off.
          const why = n === 0 ? (m.verb === 'Mark broken' ? 'None to mark' : `None ${word}`) : n < q ? `Only ${n} ${word}` : `From ${word}`;
          return (
            <button key={m.verb} type="button" className="qbtn" disabled={n < q} onClick={() => go(m, q)}>
              <b>{m.verb}{q > 1 ? ` ${q}` : ''}</b><small>{why}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
