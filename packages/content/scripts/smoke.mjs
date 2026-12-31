// Manual smoke test against a running local stack: SUPABASE_URL=… SUPABASE_ANON_KEY=… node packages/content/scripts/smoke.mjs
import { createContent } from '../src/content.ts';
const c = createContent(process.env);
const out = {};
for (const k of ['Seasons', 'Projects', 'Blog', 'Gallery', 'Sponsors', 'Support', 'Team', 'Home', 'Press', 'Coverage', 'SiteSettings', 'Socials', 'LinkCards', 'ShortUrls']) {
  const v = await c['load' + k]();
  out[k] = Array.isArray(v) ? v.length : Object.keys(v).join(',');
}
console.log(out);
