// Alt text suggestions from Cloudflare Workers AI (docs/backend.md §9, `media` → `describe`). Workers AI keeps no inputs
// or outputs and does not train on them (developers.cloudflare.com/workers-ai/platform/data-usage/).

export const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';

export const PROMPT = [
  'Write alt text for this photo from the website of BrickBot, a high-school FIRST Tech Challenge robotics team from Focșani, Romania.',
  'One plain sentence, at most 125 characters, saying what is visible: who or what, what they are doing, where if it is clear.',
  'Do not start with "Image of" or "Photo of". Do not name people or guess names, events or dates you cannot read in the photo.',
  'Reply with JSON only, no other text: {"en": "<English>", "ro": "<the same in natural Romanian, with ă â î ș ț>"}',
].join('\n');

export interface AltPair { en: string; ro: string }

/** The image to send: the smallest generated width (models downscale anyway), else the single file. Null if not a photo. */
export function describeSource(row: { key: string; kind: string; widths: number[] | null }): string | null {
  if (row.kind !== 'image') return null;
  const ws = (row.widths ?? []).filter((w) => w > 0);
  return ws.length ? `${row.key}-${Math.min(...ws)}.webp` : row.key;
}

const clean = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().replace(/^["']|["']$/g, '') : '');

/** Reads the model's answer: the first {...} block, with both languages filled. Null when it can't be used. */
export function parseAlt(text: string): AltPair | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    // Models often write Romanian with cedilla ş ţ (Turkish letters); the correct ones have a comma below: ș ț.
    const ro = clean(o.ro).replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț');
    const pair = { en: clean(o.en), ro };
    return pair.en && pair.ro ? pair : null;
  } catch {
    return null;
  }
}

export interface AiConfig { accountId: string; token: string }

export function aiConfig(): AiConfig | null {
  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')?.trim();
  const token = Deno.env.get('CLOUDFLARE_AI_TOKEN')?.trim();
  return accountId && token ? { accountId, token } : null;
}

/** Asks the model once. Returns its raw text; throws on an HTTP or API failure (no detail reaches the caller). */
export async function runVision(cfg: AiConfig, image: Uint8Array): Promise<string> {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: PROMPT, image: Array.from(image), max_tokens: 300, temperature: 0.2 }),
  });
  const out = await res.json().catch(() => null) as { success?: boolean; result?: { response?: unknown }; errors?: { message?: string }[] } | null;
  const r = out?.result?.response;
  // Workers AI returns a reply that is pure JSON already parsed, as an object; text otherwise.
  const text = typeof r === 'string' ? r : r && typeof r === 'object' ? JSON.stringify(r) : null;
  if (!res.ok || !out?.success || text === null) {
    throw new Error(`workers ai ${res.status}: ${out?.errors?.map((e) => e.message).join('; ') || `response is ${r === null ? 'null' : typeof r}`}`);
  }
  return text;
}
