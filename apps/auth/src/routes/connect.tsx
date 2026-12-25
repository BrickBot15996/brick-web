import { useMutation, useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router';
import { auth } from '../lib/auth';
import { destination } from '../lib/assistants';
import { Heading, Notice } from '../components/form';
import { Arrow } from '../components/icons';

/** The approval page of the MCP servers (docs/backend.md "AI assistants"): Supabase Auth sends the browser here. */
export function Connect() {
  const { authorization_id: id } = useSearch({ strict: false }) as { authorization_id?: string };
  const navigate = useNavigate();
  const me = useQuery({ queryKey: ['me'], queryFn: () => auth.session(), retry: false, staleTime: 0 });
  const req = useQuery({
    queryKey: ['assistant', id], queryFn: () => auth.assistantRequest(id ?? ''), enabled: !!me.data, retry: false, staleTime: Infinity, refetchOnWindowFocus: false,
  });
  const answer = useMutation({
    mutationFn: (allow: boolean) => auth.answerAssistant(req.data!, allow),
    onSuccess: (to) => (to ? window.location.assign(to) : navigate({ to: '/apps' })),
  });

  if (me.isSuccess && !me.data) return <Navigate to="/" search={{ redirect: window.location.href }} />;
  if (me.isPending || req.isPending) return <div className="step" aria-busy="true"><Heading title="Connect an AI assistant">Loading…</Heading></div>;

  const to = req.data ? destination(req.data.returnTo) : null;
  if (!req.data || !to) {
    return (
      <div className="step">
        <Heading title="Can’t connect this">
          {req.data ? 'This request would send you to an address we don’t know, so it was stopped. If you didn’t start it, close this page.' : 'This request has expired. Start connecting again from your AI assistant.'}
        </Heading>
        <div className="form"><a className="btn btn--ghost" href="/apps">Go to your apps</a></div>
      </div>
    );
  }
  const busy = answer.isPending || answer.isSuccess;
  return (
    <div className="step">
      <Heading title={`Connect ${to.name ?? req.data.name ?? 'your AI assistant'}?`}>It will work as <strong>{me.data!.email}</strong>.</Heading>
      <div className="form">
        {answer.isError && <Notice>That didn’t work. Start connecting again from your AI assistant.</Notice>}
        <ul className="points">
          <li>It can see and change what you can in the CMS and in Stock, and publish the sites. It can’t manage members.</li>
          <li>Its changes are saved under your email and marked with the assistant’s name, like “via Claude”. You answer for its mistakes, so check its work.</li>
          <li>Allow this only if you started it yourself just now. It takes you back to <strong>{to.where}</strong>.</li>
        </ul>
        <button type="button" className="btn btn--primary" aria-busy={busy} disabled={busy} onClick={() => answer.mutate(true)}>Allow<Arrow /></button>
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => answer.mutate(false)}>Don’t allow</button>
      </div>
    </div>
  );
}
