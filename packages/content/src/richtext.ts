/** Tiptap JSON (StarterKit + Image, as the CMS blog editor stores it) to HTML. No editor needed; escapes all text. */
import type { ImageRef } from './media.ts';

/** Looks an image node's CDN key up in the media index, for its variants and size. */
export type ImageLookup = (key: string) => ImageRef | null;
export interface RichNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Only http(s), mailto, tel and site-relative links survive. */
const safeHref = (h: unknown) => (typeof h === 'string' && /^(https?:|mailto:|tel:|\/|#)/i.test(h.trim()) ? h.trim() : '');

function mark(html: string, m: { type: string; attrs?: Record<string, unknown> }): string {
  switch (m.type) {
    case 'bold': return `<strong>${html}</strong>`;
    case 'italic': return `<em>${html}</em>`;
    case 'strike': return `<s>${html}</s>`;
    case 'underline': return `<u>${html}</u>`;
    case 'code': return `<code>${html}</code>`;
    case 'link': {
      const href = safeHref(m.attrs?.href);
      return href ? `<a href="${esc(href)}" rel="noopener">${html}</a>` : html;
    }
    default: return html;
  }
}

function node(n: RichNode, img?: ImageLookup): string {
  const kids = () => (n.content ?? []).map((c) => node(c, img)).join('');
  switch (n.type) {
    case 'text': return (n.marks ?? []).reduce((h, m) => mark(h, m), esc(n.text ?? ''));
    case 'paragraph': return `<p>${kids()}</p>`;
    case 'heading': { const l = Math.min(6, Math.max(2, Number(n.attrs?.level) || 2)); return `<h${l}>${kids()}</h${l}>`; }
    case 'bulletList': return `<ul>${kids()}</ul>`;
    case 'orderedList': return `<ol>${kids()}</ol>`;
    case 'listItem': return `<li>${kids()}</li>`;
    case 'blockquote': return `<blockquote>${kids()}</blockquote>`;
    case 'codeBlock': return `<pre><code>${esc((n.content ?? []).map((c) => c.text ?? '').join(''))}</code></pre>`;
    case 'horizontalRule': return '<hr>';
    case 'hardBreak': return '<br>';
    case 'image': {
      // The CMS stores the CDN key next to the src: with it the image gets its variants and its size (no layout shift).
      const alt = esc(String(n.attrs?.alt ?? ''));
      const ref = typeof n.attrs?.key === 'string' && img ? img(n.attrs.key) : null;
      if (ref) {
        const size = ref.width && ref.height ? ` width="${ref.width}" height="${ref.height}"` : '';
        const set = ref.srcset ? ` srcset="${esc(ref.srcset)}" sizes="(min-width: 860px) 760px, 100vw"` : '';
        return `<img src="${esc(ref.src)}"${set}${size} alt="${alt}" loading="lazy" decoding="async">`;
      }
      const src = safeHref(n.attrs?.src);
      return src ? `<img src="${esc(src)}" alt="${alt}" loading="lazy" decoding="async">` : '';
    }
    default: return kids();
  }
}

/** Renders a Tiptap document. Headings start at h2 (the page title is the h1). */
export function renderRichText(doc: RichNode | null | undefined, img?: ImageLookup): string {
  return doc ? (doc.content ?? []).map((n) => node(n, img)).join('') : '';
}
