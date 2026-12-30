import type { APIRoute } from 'astro';
import { isProduction } from '../lib/indexing';

/** Only the production host publishes a sitemap. */
export const GET: APIRoute = ({ site }) => {
  if (!isProduction(site)) return new Response('Not found', { status: 404 });
  const loc = new URL('/', site).href;
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${loc}</loc></url>\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
