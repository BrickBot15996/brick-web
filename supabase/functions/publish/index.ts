// Publishing (docs/backend.md "Publishing"): `start` (a member asks for a build) and `complete` (the build reports back).
import { handle, HttpError, bad } from '../_shared/http.ts';
import { adminClient, guard } from '../_shared/guard.ts';
import {
  callbackAuthorized, HOOK_SECRET, hookUrl, isTarget, missingPermissions, parseTargets, PERMISSION_FOR, SITE_LABEL, type Target,
} from '../_shared/publish.ts';

const HOOK_TIMEOUT_MS = 10_000;

/** POSTs the target's deploy hook. Throws without detail when it can't be done; the log never holds the URL. */
async function triggerBuild(target: Target): Promise<void> {
  const url = hookUrl(Deno.env.get(HOOK_SECRET[target]));
  if (!url) {
    console.error(`publish: ${HOOK_SECRET[target]} is missing or not a URL`);
    throw new Error('hook failed');
  }
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(HOOK_TIMEOUT_MS) });
  } catch {
    console.error(`publish: ${target} deploy hook unreachable`);
    throw new Error('hook failed');
  }
  await res.body?.cancel();
  if (!res.ok) {
    console.error(`publish: ${target} deploy hook answered ${res.status}`);
    throw new Error('hook failed');
  }
}

async function start(req: Request, body: Record<string, unknown>) {
  const c = await guard(req, 'cms');
  const targets = parseTargets(body.targets);
  if (!targets) throw bad('Pick the website, the linktree or both.');

  // The caller needs the permission for every site they ask for (the database helpers read the tables, not the JWT).
  const checks = await Promise.all(targets.map(async (t) => {
    const { data, error } = await c.user.rpc('has_permission', { p: PERMISSION_FOR[t] });
    if (error) throw new Error('permission check failed');
    return [PERMISSION_FOR[t], data === true] as const;
  }));
  const held = new Map(checks);
  const denied = missingPermissions(targets, (p) => held.get(p) === true);
  if (denied.length > 0) {
    throw new HttpError(403, 'forbidden', `Your account isn’t allowed to publish the ${denied.map((t) => SITE_LABEL[t]).join(' or the ')}.`);
  }

  const { data: runId, error } = await c.admin.rpc('publish_start', { p_targets: targets, p_actor: c.userId });
  if (error) throw new Error('could not record the run');
  if (!runId) throw new HttpError(409, 'already-building', 'A publish is already in progress. Wait for it to finish, then try again.');

  for (const t of targets) {
    try {
      await triggerBuild(t);
    } catch {
      await c.admin.from('publish_runs').update({ state: 'failed', finished_at: new Date().toISOString() }).eq('id', runId).eq('state', 'building');
      throw new HttpError(502, 'build-not-started', `The ${SITE_LABEL[t]} build couldn’t be started. Nothing was published; try again in a moment, and tell the owner if it keeps failing.`);
    }
  }

  // Best effort, as the caller (the activity policy ties actor_id to auth.uid()).
  await c.user.from('activity').insert({
    action: 'started publishing',
    target_label: targets.length === 2 ? 'the website and links' : targets[0] === 'links' ? 'the linktree' : 'the website',
    module: 'Publish',
    href: '/',
  }).then(() => {}, () => {});

  return { runId, targets };
}

/**
 * A build reports in. No JWT: the build holds the shared secret. A completion with no matching building run (a build
 * from a git push or the scheduler, or one that outlived the 15-minute window) is a no-op answered 200, because the
 * build did nothing wrong and a failing callback must never look like a failed deploy.
 */
async function complete(req: Request, body: Record<string, unknown>) {
  if (!callbackAuthorized(Deno.env.get('PUBLISH_CALLBACK_SECRET'), req.headers.get('x-publish-secret'))) {
    throw new HttpError(401, 'unauthorized', 'Not allowed.');
  }
  if (!isTarget(body.target)) throw bad('Unknown target.');
  if (typeof body.ok !== 'boolean') throw bad('Say whether the build succeeded (ok).');
  const { data, error } = await adminClient().rpc('publish_complete', { p_target: body.target, p_ok: body.ok });
  if (error) throw new Error('could not record the completion');
  return { matched: data !== null, state: data ?? null };
}

Deno.serve(handle((req, body) => {
  switch (body.action) {
    case 'start': return start(req, body);
    case 'complete': return complete(req, body);
    default: throw bad('Unknown action.');
  }
}));
