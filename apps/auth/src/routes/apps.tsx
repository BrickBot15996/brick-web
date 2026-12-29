import type { ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { auth } from '../lib/auth';
import { CopyField, Heading, Notice } from '../components/form';
import { Arrow } from '../components/icons';

const CMS = import.meta.env.VITE_CMS_URL;
const STOCK = import.meta.env.VITE_STOCK_URL;

/** The public demo has no MCP server to connect an assistant to. */
const DEMO = import.meta.env.VITE_DEMO === 'true';

/** Apps a member may open, from their permissions. New team apps add an entry here with the permissions that unlock it. */
const APPS = [
  { name: 'Content manager', note: 'Website, linktree, donation site and team settings', href: CMS, allows: (p: string[]) => p.some((x) => x.startsWith('cms.') || x === 'admin') },
  { name: 'Parts inventory', note: 'What the team has, where it is, and who changed it', href: STOCK, allows: (p: string[]) => p.includes('stock') },
];

export function Apps() {
  const navigate = useNavigate();
  const me = useQuery({ queryKey: ['me'], queryFn: () => auth.session(), retry: false, staleTime: 0 });

  if (me.isPending) return <div className="step" aria-busy="true"><Heading title="Your apps">Loading…</Heading></div>;
  if (!me.data) return <Navigate to="/" />;

  const user = me.data;
  const apps = APPS.filter((a) => a.allows(user.permissions));
  async function out() {
    try { await auth.signOut(); } catch { /* the browser's session is gone either way */ }
    navigate({ to: '/' });
  }
  return (
    <div className="step">
      <Heading title="Your apps">Signed in as <strong>{user.email}</strong>.</Heading>
      <div className="form">
        {apps.length === 0 && <p className="fine">Your account has no apps yet. Ask a team admin for access.</p>}
        {apps.map((a) => (
          <div key={a.name} className="app-entry">
            <a className="btn btn--primary" href={a.href}>{a.name}<Arrow /></a>
            <p className="fine">{a.note}</p>
          </div>
        ))}
        {user.permissions.some((p) => p === 'stock' || p.startsWith('cms.')) && (DEMO ? <AssistantsOff /> : <Assistants />)}
        <button type="button" className="btn btn--ghost" onClick={out}>Sign out</button>
      </div>
    </div>
  );
}

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const MCP = `${window.location.origin}/mcp`;

const page = (href: string) => <a href={`https://${href}`} target="_blank" rel="noreferrer">{href}</a>;

/** How to add the address above in each assistant. The menus are theirs and change; last checked 2026-12-25. */
const ASSISTANTS: { name: string; steps: ReactNode[]; note?: ReactNode }[] = [
  {
    name: 'Claude',
    steps: [<>In Claude, open the connectors page and choose <b>+ Add</b>, then <b>Add custom connector</b>.</>, <>Name it BrickBot, paste the address and add it.</>, <>Choose <b>Connect</b>.</>],
    note: <><p>Or in Claude Code, run this in a terminal:</p><CopyField label="Command for Claude Code" value={`claude mcp add --scope user --transport http brickbot ${MCP} && claude mcp login brickbot`} /></>,
  },
  {
    name: 'ChatGPT',
    steps: [<>Open {page('chatgpt.com/plugins')}, choose <b>+</b>, then <b>Add custom MCP server</b>.</>, <>Name it BrickBot and paste the address under <b>Connection</b>.</>, <>Confirm that you understand and choose <b>Create as a plugin</b>.</>],
    note: <><p>This needs a Business, Enterprise or Edu plan, and an admin may have to add it. On other plans, use Codex. Run this in a terminal:</p><CopyField label="Command for Codex" value={`codex mcp add brickbot --url ${MCP} && codex mcp login brickbot`} /></>,
  },
  {
    name: 'Gemini',
    steps: [<>Open {page('gemini.google.com/customize/connectors')} and choose <b>+ Custom</b>.</>, <>Paste the address. Leave the client ID and secret empty.</>, <>Choose <b>Next</b>, then <b>Authorize</b>.</>],
  },
  {
    name: 'Grok',
    steps: [<>Open {page('grok.com/connectors')} and choose <b>New Connector</b>, then <b>Custom</b>.</>, <>Name it BrickBot and paste the address.</>],
  },
];

/** The public demo's stand-in for the section below: visitors should know the feature exists. */
function AssistantsOff() {
  return (
    <section className="assistants" aria-labelledby="assistants-h">
      <h2 id="assistants-h">Connect an AI assistant</h2>
      <p className="fine"><b>MCP connections are disabled on the demo account.</b> On a member’s account, this is where you connect Claude, ChatGPT, Gemini or Grok to the apps above. It works with that member’s permissions, and its changes are marked with its name, like “via Claude”.</p>
    </section>
  );
}

/** Connecting an AI assistant (docs/backend.md "AI assistants"), and the ones already working as this member. */
function Assistants() {
  const list = useQuery({ queryKey: ['assistants'], queryFn: () => auth.assistants(), retry: false });
  const off = useMutation({ mutationFn: (id: string) => auth.disconnectAssistant(id), onSuccess: () => list.refetch() });
  return (
    <section className="assistants" aria-labelledby="assistants-h">
      <h2 id="assistants-h">Connect an AI assistant</h2>
      <p className="fine">It can do what you can in the apps above, except manage members. Its changes are saved under your email, marked with its name, like “via Claude”.</p>
      <CopyField label="Address for AI assistants" value={MCP} />
      {ASSISTANTS.map((a) => (
        <details key={a.name} name="assistant">
          <summary>{a.name}</summary>
          <ol>{a.steps.map((step, i) => <li key={i}>{step}</li>)}<li>Sign in if asked, then choose <b>Allow</b>.</li></ol>
          {a.note}
        </details>
      ))}
      {off.isError && <Notice>Couldn’t disconnect it. Try again.</Notice>}
      {!!list.data?.length && <h3>Connected</h3>}
      {list.data?.map((a) => (
        <div key={a.id} className="row">
          <span>{a.name} <small className="fine">since {when.format(new Date(a.since))}</small></span>
          <button type="button" className="link" disabled={off.isPending} onClick={() => off.mutate(a.id)} aria-label={`Disconnect ${a.name}`}>Disconnect</button>
        </div>
      ))}
    </section>
  );
}
