/**
 * The few Markdown shapes CMS text fields use (FAQ answers, the sponsorship steps, the join requirements, "what students
 * do"): paragraphs, `-` and `1.` lists, **bold**, *italic* and [links](https://…). Everything is escaped first.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safe = (h: string) => (/^(https?:|mailto:|tel:|\/|#)/i.test(h.trim()) ? h.trim() : '');

/** A title to HTML: *words* are set in yellow. */
export const hl = (title: string): string => esc(title).replace(/\*(.+?)\*/g, '<span class="hl">$1</span>');
/** The same title as plain text, for labels. */
export const plainTitle = (title: string): string => title.replace(/\*(.+?)\*/g, '$1');

/** Inline Markdown to HTML (no block elements). */
export function inline(md: string): string {
  return esc(md)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=$|[\s).,;:!?])/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
      const h = safe(url.replace(/&amp;/g, '&'));
      return h ? `<a href="${esc(h)}" rel="noopener">${text}</a>` : text;
    });
}

/** Paragraphs for one <p>, with a line break between them. */
export const inlineParagraphs = (md: string): string => md.trim().split(/\n{2,}/).map((p) => inline(p.replace(/\n/g, ' '))).join('<br><br>');

const BULLET = /^\s*(?:[-*]|\d+\.)\s+/;
/** Items of a `-` or `1.` list, each plain Markdown. Lines that are not list items are ignored. */
export const listItems = (md: string): string[] => md.split('\n').filter((l) => BULLET.test(l)).map((l) => l.replace(BULLET, '').trim());
/** The text before the first list item (all of it when there is no list). */
export function beforeList(md: string): string {
  const lines = md.split('\n');
  const i = lines.findIndex((l) => BULLET.test(l));
  return (i < 0 ? lines : lines.slice(0, i)).join('\n').trim();
}

/** Sponsorship steps: `1. **Title.** Text` per line. A step without bold text gets no title. */
export function steps(md: string): { t: string; d: string }[] {
  return listItems(md).map((item) => {
    const m = item.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    return m ? { t: m[1].replace(/[.:]\s*$/, ''), d: m[2] } : { t: '', d: item };
  });
}
