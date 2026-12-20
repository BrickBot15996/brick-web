#!/usr/bin/env node
// Tells the CMS that a Workers Builds deploy finished: `node scripts/publish-done.mjs <website|links|donate>`.
// Run it AFTER a successful deploy (docs/backend.md "Publishing"). It never fails the build: a missing setting, a
// network error or a refusal only prints one line and exits 0. The secret is never printed.

const target = process.argv[2];
const url = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const secret = process.env.PUBLISH_CALLBACK_SECRET ?? '';

if (!['website', 'links', 'donate'].includes(target)) {
  console.log('publish-done: usage: publish-done.mjs <website|links|donate>; skipped.');
  process.exit(0);
}
if (!url || !secret) {
  console.log('publish-done: SUPABASE_URL or PUBLISH_CALLBACK_SECRET is not set; skipped.');
  process.exit(0);
}

try {
  const res = await fetch(`${url}/functions/v1/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-publish-secret': secret },
    body: JSON.stringify({ action: 'complete', target, ok: true }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    console.log(`publish-done: the CMS answered ${res.status}; skipped.`);
  } else {
    const out = await res.json().catch(() => ({}));
    console.log(out.matched ? `publish-done: ${target} reported (${out.state}).` : `publish-done: no CMS publish was waiting for ${target}; nothing to do.`);
  }
} catch {
  console.log('publish-done: could not reach the CMS; skipped.');
}
process.exit(0);
