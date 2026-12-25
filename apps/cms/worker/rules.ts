/** The checks the CMS's forms make that the database does not. Pure, tested in rules.test.mjs. */

type Bi = { en: unknown; ro: unknown };
const isBi = (v: unknown): v is Bi => !!v && typeof v === 'object' && 'en' in v && 'ro' in v;
const blank = (v: unknown) => (typeof v === 'string' ? v.trim() === '' : Array.isArray(v) ? v.length === 0 : false);

/** Paths of texts written in one language only. Everything on the site is bilingual. */
export function missingLanguage(v: unknown, path = ''): string[] {
  if (isBi(v) && (typeof v.en === 'string' || Array.isArray(v.en))) {
    return blank(v.en) === blank(v.ro) ? [] : [`${path}.${blank(v.en) ? 'en' : 'ro'}`];
  }
  if (!v || typeof v !== 'object') return [];
  return Object.entries(v).flatMap(([k, x]) => missingLanguage(x, path ? `${path}.${k}` : k));
}

const NODES = new Set(['doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'horizontalRule', 'hardBreak', 'image']);
const MARKS = new Set(['bold', 'italic', 'link']);
type Node = { type?: unknown; attrs?: { level?: unknown }; content?: unknown; marks?: { type?: unknown }[]; text?: unknown };

/** What the CMS's editor could not open in a post body, or null. It refuses the whole text over one unknown node. */
export function bodyProblem(n: Node): string | null {
  if (!n || typeof n !== 'object' || !NODES.has(n.type as string)) return `"${String(n?.type)}" is not a kind of block the editor has. Use: ${[...NODES].join(', ')}.`;
  if (n.type === 'text' && (typeof n.text !== 'string' || n.text === '')) return 'A text node needs a non-empty `text`.';
  if (n.type === 'heading' && n.attrs?.level !== 2 && n.attrs?.level !== 3) return 'A heading needs attrs.level 2 or 3.';
  for (const m of n.marks ?? []) if (!MARKS.has(m?.type as string)) return `"${String(m?.type)}" is not a mark the editor has. Use: ${[...MARKS].join(', ')}.`;
  if (n.content !== undefined && !Array.isArray(n.content)) return '`content` must be a list.';
  for (const c of (n.content as Node[] | undefined) ?? []) { const p = bodyProblem(c); if (p) return p; }
  return null;
}
