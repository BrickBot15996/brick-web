// Alt text suggestions from Cloudflare Workers AI (docs/backend.md §9, `media` → `describe`). Workers AI keeps no inputs
// or outputs and does not train on them (developers.cloudflare.com/workers-ai/platform/data-usage/).

export const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';

// What the model can't know from pixels, as conditional facts: an 11B model turns unconditional ones into a template
// and invents competitions, places and years, so each one says what must be visible first.
const TEAM = [
  'Describe this photo for a blind visitor of the website of BrickBot, a high-school robotics team (FIRST Tech Challenge) from Focșani, Romania.',
  'Describe only what you can actually see. Never invent an event, a competition, a place, a year or an activity.',
  'How to name what you see, only when you see it:',
  '- Young people in matching team T-shirts (bright yellow, burgundy, or a brownish burgundy, often with a round logo): "BrickBot team members" (or "the BrickBot team"), not "people in yellow shirts".',
  '- The number 15996 on a robot, banner or shirt means BrickBot.',
  '- A square arena with grey foam floor tiles and low clear walls: "a competition field". Not a table, a mat or a floor.',
  '- A small wheeled machine with metal parts, motors and wires: "a robot", or "their robot" when team members are working on it or holding it.',
  '- A field set up outdoors, in a square, a school or a hall, with children or families watching: "a robot demonstration", not a competition.',
  'If the photo shows something else (a classroom, a tent, a stage, a street), say that instead. Only call it a competition when you see a competition field with walls, other teams, or a crowded venue.',
].join('\n');

const RULES = [
  'Write one plain sentence, at most 125 characters: who, doing what, where. Name the activity, not clothing colours.',
  'Do not start with "Image of" or "Photo of". Do not name individual people.',
  'Reply with JSON only, no other text: {"en": "<English>", "ro": "<the same in correct, natural Romanian, with diacritics ă â î ș ț>"}',
].join('\n');

/** The prompt, with what is known about this photo from where it is filed (season, project). */
export function promptFor(context: string[] = []): string {
  return [TEAM, context.length ? `About this photo:\n${context.map((c) => `- ${c}`).join('\n')}` : '', RULES].filter(Boolean).join('\n\n');
}

/** What the folder says about a file: gallery/{season}/ and seasons/{season}/ give a season id, projects/{project}/ a project id. */
export function placeOf(key: string): { season?: string; project?: string } {
  const [top, id] = key.split('/');
  if (!id || !key.slice(top.length + id.length + 2)) return {};
  if ((top === 'gallery' || top === 'seasons') && id !== 'general') return { season: id };
  if (top === 'projects') return { project: id };
  return {};
}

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
export async function runVision(cfg: AiConfig, image: Uint8Array, prompt = promptFor()): Promise<string> {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, image: Array.from(image), max_tokens: 300, temperature: 0.2 }),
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
