// Media library backend (docs/backend.md §6, §9): presigned uploads to R2 and deletes that also remove the row.
import { handle, HttpError, bad } from '../_shared/http.ts';
import { guard } from '../_shared/guard.ts';
import { validateObject, KeyError, type ObjectSpec } from '../_shared/keys.ts';
import { validatedObjectsOf, type MediaRow } from '../_shared/keys.ts';
import { deleteObject, presign, r2Config } from '../_shared/r2.ts';
import { aiConfig, describeSource, parseAlt, placeOf, promptFor, runVision } from '../_shared/describe.ts';

const MAX_OBJECTS = 12; // 4 widths and a poster fit comfortably
const EXPIRES = 600;
const SVG_DISPOSITION = 'attachment';
const MAX_DESCRIBE_BYTES = 4 * 1024 * 1024;

async function sign(body: Record<string, unknown>) {
  const list = body.objects;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_OBJECTS) throw bad(`Send between 1 and ${MAX_OBJECTS} objects.`);
  let specs: ObjectSpec[];
  try { specs = list.map(validateObject); } catch (e) { if (e instanceof KeyError) throw bad(e.message, 'invalid-key'); throw e; }
  if (new Set(specs.map((s) => s.key)).size !== specs.length) throw bad('The same file appears twice.', 'invalid-key');
  const cfg = r2Config();
  const urls = await Promise.all(specs.map(async (s) => ({
    key: s.key,
    url: await presign(cfg, s.key, {
      method: 'PUT', contentType: s.contentType, contentLength: s.size, expiresSeconds: EXPIRES,
      // SVGs are stored as downloads, so a scripted one never runs as a page on the CDN host (docs/backend.md §10).
      contentDisposition: s.contentType === 'image/svg+xml' ? SVG_DISPOSITION : undefined,
    }),
  })));
  return { urls };
}

async function remove(c: Awaited<ReturnType<typeof guard>>, body: Record<string, unknown>) {
  // The row is deleted with the service role, so the audit log could not say an AI assistant did it (docs/backend.md "AI assistants").
  if (c.claims.client_id) throw new HttpError(403, 'forbidden', 'AI assistants can’t delete files. Delete it in the CMS.');
  if (typeof body.key !== 'string' || !body.key) throw bad('Say which file.');
  const { data, error } = await c.admin.from('media').select('key, kind, widths, poster').eq('key', body.key).maybeSingle();
  if (error) throw new Error('media lookup failed');
  if (!data) throw new HttpError(404, 'not-found', 'That file isn’t in the library.');
  let keys: string[];
  try { keys = validatedObjectsOf(data as MediaRow); } catch (e) {
    if (e instanceof KeyError) throw bad('That file can’t be deleted here.', 'invalid-key');
    throw e;
  }
  const cfg = r2Config();
  try {
    for (const k of keys) await deleteObject(cfg, k);
  } catch {
    console.error('media: R2 delete failed');
    throw new HttpError(502, 'storage-failed', 'The file couldn’t be removed from storage. Nothing was deleted; try again.');
  }
  // Through the rpc so the audit log names the member, not the service role.
  const { error: delErr } = await c.admin.rpc('media_delete', { p_key: body.key, p_actor: c.userId });
  if (delErr) throw new Error('media row delete failed');
  return { deleted: true };
}

/** What the library knows about a photo from its folder: the season's game and years, or the project's name. Best effort. */
async function photoContext(c: Awaited<ReturnType<typeof guard>>, key: string): Promise<string[]> {
  const { season, project } = placeOf(key);
  if (season) {
    const { data } = await c.admin.from('seasons').select('game, years').eq('id', season).maybeSingle();
    if (data) return [`It is from BrickBot's ${data.years} FTC season, whose game is called ${data.game}.`];
  }
  if (project) {
    const { data } = await c.admin.from('projects').select('name, summary').eq('id', project).maybeSingle();
    const name = (data?.name as { en?: string } | null)?.en, what = (data?.summary as { en?: string } | null)?.en;
    if (name) return [`It is from ${name}, a BrickBot project${what ? `: ${what}` : '.'}`];
  }
  return [];
}

/** Suggests alt text in both languages for a library photo. The CMS fills empty fields with it; editors check it. */
async function describe(c: Awaited<ReturnType<typeof guard>>, body: Record<string, unknown>) {
  const cfg = aiConfig();
  if (!cfg) throw new HttpError(503, 'not-configured', 'Alt text suggestions aren’t set up yet.');
  if (typeof body.key !== 'string' || !body.key) throw bad('Say which file.');
  const { data, error } = await c.admin.from('media').select('key, kind, widths').eq('key', body.key).maybeSingle();
  if (error) throw new Error('media lookup failed');
  if (!data) throw new HttpError(404, 'not-found', 'That file isn’t in the library.');
  const src = describeSource(data as { key: string; kind: string; widths: number[] | null });
  if (!src) throw bad('Only photos can be described.', 'not-a-photo');
  // Read straight from R2 with a short-lived signed GET, so only library files can be sent (never an arbitrary URL).
  const file = await fetch(await presign(r2Config(), src, { method: 'GET', expiresSeconds: 60 }));
  if (!file.ok) throw new HttpError(502, 'storage-failed', 'The photo couldn’t be read from storage.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > MAX_DESCRIBE_BYTES) throw bad('That photo is too large to describe.', 'too-large');
  let text: string;
  try { text = await runVision(cfg, bytes, promptFor(await photoContext(c, body.key))); } catch (e) {
    console.error('describe:', e instanceof Error ? e.message : 'failed');
    throw new HttpError(502, 'ai-failed', 'No suggestion this time. Try again, or write it yourself.');
  }
  const alt = parseAlt(text);
  if (!alt) throw new HttpError(502, 'ai-failed', 'No usable suggestion this time. Try again, or write it yourself.');
  return { alt };
}

Deno.serve(handle(async (req, body) => {
  const c = await guard(req, 'cms');
  switch (body.action) {
    case 'sign': return sign(body);
    case 'delete': return remove(c, body);
    case 'describe': return describe(c, body);
    default: throw bad('Unknown action.');
  }
}));
