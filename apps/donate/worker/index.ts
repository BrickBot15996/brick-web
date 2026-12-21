/**
 * The donate site's only Worker code: the bare domain "/" redirects to /ro/ or /en/ by the browser's Accept-Language,
 * exactly like the website (it is the website's Worker, reused, so the two never disagree). It runs for "/" alone
 * (`assets.run_worker_first` in wrangler.jsonc); every other path is served straight from the static assets.
 */
export { default } from '../../website/worker/index';
