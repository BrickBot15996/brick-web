import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destination } from '../src/lib/assistants.ts';

test('destination: this computer and the known assistants only', () => {
  for (const local of ['http://localhost:53412/callback', 'http://127.0.0.1:1/x', 'http://127.0.0.1/callback/XuuuHAzz']) assert.deepEqual(destination(local), { name: null, where: 'an app on this computer' });
  for (const [name, url] of [
    ['Claude', 'https://claude.ai/api/mcp/auth_callback'],
    ['ChatGPT', 'https://chatgpt.com/connector_platform_oauth_redirect'],
    ['ChatGPT', 'https://chatgpt.com/connector/oauth/abc123'],
    ['Gemini', 'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123456789abcdef01234567'],
    ['Grok', 'https://grok.com/connectors-oauth-exchange-code/'],
    ['Grok', 'https://grok.com/connectors-oauth-exchange-code/?code=x&state=y'],
  ]) assert.deepEqual(destination(url), { name, where: name }, url);
  for (const bad of [
    'https://claude.ai.evil.com/api/mcp/x', 'https://evil.com/claude.ai', 'http://claude.ai/api/mcp/auth_callback', 'https://localhost.evil.com/', 'https://claude.ai@evil.com/',
    'https://chatgpt.com/g/someone', 'https://grok.com/share/x', 'https://grok.com/x/../connectors',
    // another developer's project on Google's shared address
    'https://oauth-redirect.googleusercontent.com/r/evil-project', 'https://oauth-redirect.googleusercontent.com/r/evil/../user_bound', 'https://storage.googleusercontent.com/r/user_bound_custom-mcp-1',
    'javascript:alert(1)', 'cursor://x', '',
  ]) assert.equal(destination(bad), null, bad);
});
