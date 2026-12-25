/**
 * BrickBot's MCP server for AI assistants, https://auth.brickbot.ro/mcp (docs/backend.md "AI assistants"). One address for every
 * team app: a member sees the tools their permissions allow. It runs only for the paths in wrangler.jsonc `run_worker_first`; the
 * app itself stays plain static assets. A new team app adds its tools here.
 */
import { cmsTools } from './cms';
import { serveMcp } from './server';
import { stockTools } from './stock';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;

export default {
  fetch: serveMcp({
    name: 'BrickBot', tools: [...cmsTools, ...stockTools], supabaseUrl: __SUPABASE_URL__, anonKey: __SUPABASE_ANON_KEY__,
    instructions: `BrickBot is a school robotics team. You see only the tools this member may use.
cms_*: the content of the website (brickbot.ro, English and Romanian), the linktree and the donation site. Start with cms_describe. Saving does not publish.
stock_*: the parts inventory. A part has a name, an optional type and one shelf; its pieces are available, in_use, broken or in_shipment. Changes are live at once.`,
  }),
};
