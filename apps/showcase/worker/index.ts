/** Reached only when no file matches. A path inside a demo is one of its client-side routes; anything else gets the home page as a 404. */
interface Env {
  ASSETS: { fetch(url: URL): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const demo = url.pathname.match(/^\/(auth|cms|stock)\//)?.[0];
    const page = await env.ASSETS.fetch(new URL(demo ?? '/', url));
    return demo ? page : new Response(page.body, { status: 404, headers: page.headers });
  },
};
