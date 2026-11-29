/**
 * Media URLs on cdn.brickbot.ro (CLAUDE.md §11) for files that are not in the `media` table: the static brand and
 * third-party marks (`brand/…`, `external/…`). Content images go through the media index (`content.loadMedia()`).
 */
const BASE = String(import.meta.env.PUBLIC_CDN_URL).replace(/\/$/, '');

export function cdn(key: string): string {
  if (/^https?:\/\//.test(key)) return key; // already a full URL (a file still on a legacy path)
  return `${BASE}/${key.replace(/^\//, '')}`;
}

/** The widest file of an image (its largest generated variant, or the single file): lightbox, download and social previews. */
export function fullSrc(ref: { src: string; srcset?: string }): string {
  return ref.srcset ? ref.srcset.split(', ').pop()!.replace(/\s+\d+w$/, '') : ref.src;
}
