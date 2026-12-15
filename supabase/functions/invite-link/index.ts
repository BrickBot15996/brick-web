// Opens an invite link (docs/backend.md "Invites"). Public: the person has no session yet; the 256-bit link token is
// the credential. The first open uses up every invite link of that member and returns a fresh Auth invite token,
// which the auth app verifies straight away to sign them in and let them choose a password.
import { handle, HttpError, bad } from '../_shared/http.ts';
import { adminClient } from '../_shared/guard.ts';
import { hashInviteToken } from '../_shared/crypto.ts';

const used = () => new HttpError(410, 'link-used', 'This invite link was already used.');

Deno.serve(handle(async (_req, body) => {
  if (body.action !== 'open') throw bad('Unknown action.');
  const code = typeof body.code === 'string' ? body.code : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw used();
  const admin = adminClient();
  const hash = await hashInviteToken(code);

  // Claim the link before anything else, so two opens at the same moment can't both get in.
  const { data: link, error } = await admin.from('invite_links').delete().eq('token_hash', hash).select('user_id').maybeSingle();
  if (error) throw new Error(`invite link lookup failed: ${error.code ?? ''}`);
  if (!link) throw used();
  const { data: m, error: mErr } = await admin.from('members').select('email, deactivated_at').eq('user_id', link.user_id).maybeSingle();
  if (mErr) throw new Error(`member lookup failed: ${mErr.code ?? ''}`);
  if (!m || m.deactivated_at) throw used();

  const { data, error: e } = await admin.auth.admin.generateLink({ type: 'invite', email: m.email });
  const tokenHash = data?.properties?.hashed_token;
  if (e || !tokenHash) {
    // Auth refuses an invite for an account that is already set up: that member already joined.
    if (e && (e.status === 422 || /already|exists/i.test(e.message))) {
      await admin.from('invite_links').delete().eq('user_id', link.user_id);
      throw used();
    }
    await admin.from('invite_links').insert({ token_hash: hash, user_id: link.user_id }); // nothing happened: the link stays usable
    console.error(`invite-link: generateLink failed (${e?.status ?? '?'})`);
    throw new HttpError(502, 'link-failed', 'We couldn’t open the invite just now. Try the link again in a moment.');
  }
  // The account is being set up now, so the member's other invite emails stop working too.
  await admin.from('invite_links').delete().eq('user_id', link.user_id);
  return { tokenHash };
}));
