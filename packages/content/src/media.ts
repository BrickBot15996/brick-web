/**
 * Media URLs on cdn.brickbot.ro (CLAUDE.md §11) and the `media` table.
 *
 * Content columns store CDN keys. A key is one of:
 *  - a CMS raster upload: the base key without extension ("seasons/decode/team-photo.k3f9a2"); it has a `media` row with
 *    `widths`, and its variants are `{key}-{width}.webp`;
 *  - a CMS svg / pdf / video upload: the full key with its extension, stored once (a `media` row, no widths);
 *  - a hand-uploaded placeholder ("seasons/decode/team-photo.webp"): no `media` row, a single file, no srcset;
 *  - a full http(s) URL (a file still on a legacy path): used as is.
 */

export interface MediaRow {
  key: string;
  kind: 'image' | 'svg' | 'pdf' | 'video' | 'other';
  width: number | null;
  height: number | null;
  widths: number[] | null;
  poster: string | null;
}

/** What a site needs to render an image. `width`/`height` are the original's size, known only for CMS uploads. */
export interface ImageRef {
  key: string;
  src: string;
  /** Present only for CMS raster uploads: every generated width. */
  srcset?: string;
  width?: number;
  height?: number;
}

const isUrl = (k: string) => /^https?:\/\//.test(k);

/** The widest generated width not above 960 (a sensible default `src`), else the smallest one. */
export function middleWidth(widths: number[]): number {
  const sorted = [...widths].sort((a, b) => a - b);
  const fit = sorted.filter((w) => w <= 960);
  return fit.length ? fit[fit.length - 1] : sorted[0];
}

/** The widest variant the sites ever request. */
const MAX_SERVED_WIDTH = 1600;

export class MediaIndex {
  readonly #rows = new Map<string, MediaRow>();
  readonly #cdn: string;

  constructor(rows: MediaRow[], cdnUrl = 'https://cdn.brickbot.ro') {
    for (const r of rows) this.#rows.set(r.key, r);
    this.#cdn = cdnUrl.replace(/\/$/, '');
  }

  /** The URL of an object key (a full URL passes through). */
  url(key: string): string {
    return isUrl(key) ? key : `${this.#cdn}/${key.replace(/^\//, '')}`;
  }

  get(key: string): MediaRow | undefined {
    return this.#rows.get(key);
  }

  /** `src`, `srcset` and dimensions of an image key. Never throws: an unknown key is a single-file placeholder. */
  img(key: string): ImageRef {
    const row = this.#rows.get(key);
    const dims = row?.width && row.height ? { width: row.width, height: row.height } : {};
    if (row?.kind === 'image' && row.widths?.length) {
      // The 2560 variant is never served: it loads too slowly, and 1600 is sharp enough for the page and the lightbox.
      const sorted = [...row.widths].sort((a, b) => a - b);
      const capped = sorted.filter((w) => w <= MAX_SERVED_WIDTH);
      const ws = capped.length ? capped : sorted.slice(0, 1);
      return {
        key, ...dims,
        src: this.url(`${key}-${middleWidth(ws)}.webp`),
        srcset: ws.map((w) => `${this.url(`${key}-${w}.webp`)} ${w}w`).join(', '),
      };
    }
    return { key, src: this.url(key), ...dims };
  }

  /** `img()` for a column that may be empty. */
  maybe(key: string | null | undefined): ImageRef | null {
    return key ? this.img(key) : null;
  }

  /** The poster of a video key: its `media.poster`, else `{name}.poster.webp` next to a hand-uploaded `{name}.mp4`. */
  poster(videoKey: string): ImageRef | null {
    const row = this.#rows.get(videoKey);
    if (row?.poster) return this.img(row.poster);
    if (/\.mp4$/.test(videoKey)) return this.img(videoKey.replace(/\.mp4$/, '.poster.webp'));
    return null;
  }
}
