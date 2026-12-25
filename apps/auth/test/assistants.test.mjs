import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destination } from '../src/lib/assistants.ts';

test('destination: this computer and the known assistants only', () => {
  assert.equal(destination('http://localhost:53412/callback'), 'an app on this computer');
  assert.equal(destination('http://127.0.0.1:1/x'), 'an app on this computer');
  assert.equal(destination('https://claude.ai/api/mcp/auth_callback'), 'claude.ai');
  for (const bad of ['https://claude.ai.evil.com/cb', 'https://evil.com/claude.ai', 'http://claude.ai/cb', 'https://localhost.evil.com/', 'https://claude.ai@evil.com/', 'javascript:alert(1)', 'cursor://x', '']) {
    assert.equal(destination(bad), null, bad);
  }
});
