import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { shareImages } from '../../lib/share';
import { cdn } from '../../lib/cdn';

export async function getStaticPaths() {
  return [...(await shareImages())].map(([name, photo]) => ({ params: { name }, props: { photo } }));
}

const download = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Share image: ${url} answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};
let mark: Promise<Buffer> | undefined;
/** The wordmark in the exact brand yellow (the file on the CDN is #ff0; pages draw it as a mask). */
const wordmark = () => (mark ??= download(cdn('brand/wordmark.svg'))
  .then((svg) => sharp(Buffer.from(svg.toString().replace(/#ff0\b/gi, '#FFEC17')), { density: 150 }).resize({ width: 400 }).png().toBuffer()));

const SHADE = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".88"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/><rect y="618" width="1200" height="12" fill="#FFEC17"/></svg>`);

export const GET: APIRoute = async ({ props }) => {
  const jpg = await sharp(await download(props.photo as string))
    .resize(1200, 630, { fit: 'cover' })
    .composite([{ input: SHADE }, { input: await wordmark(), left: 48, top: 514 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
