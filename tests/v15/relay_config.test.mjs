import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../js/ai-config.js', import.meta.url), 'utf8');
function config(relay) {
  const window = { location: { search: '?relay=https://elka-gemini-relay.old.workers.dev' },
    localStorage: { getItem: () => 'https://elka-gemini-relay.old.workers.dev' },
    ELKA: { AI_CONFIG: { relay: 'https://elka-gemini-relay.old.workers.dev' } } };
  const script = relay === undefined ? source :
    source.replace("const deployedRelay = '';", 'const deployedRelay = ' + JSON.stringify(relay) + ';');
  runInNewContext(script, { window });
  return window.ELKA.AI_CONFIG;
}
test('review starts unconfigured and ignores stale, URL or preloaded relay values', () => {
  const actual = config();
  assert.equal(actual.relay, '');
  assert.equal(actual.publicSessions, true);
  assert.equal(actual.isolated, true);
  assert.ok(Object.isFrozen(actual));
});
test('only exact isolated HTTPS V14 or V15 Worker origins may be configured', () => {
  for (const relay of ['https://elka-gemini-v14.review-account.workers.dev',
    'https://elka-gemini-v15.review-account.workers.dev/']) {
    assert.equal(config(relay).relay, relay.replace(/\/$/, ''));
  }
  for (const relay of [
    'https://elka-gemini-relay.old.workers.dev',
    'https://elka-gemini-v15.review-account.workers.dev.evil.test',
    'https://elka-gemini-v15.review-account.workers.dev/?redirect=old',
    'https://elka-gemini-v15.review-account.workers.dev/other',
    'https://elka-gemini-v15.review-account.workers.dev:8443',
    'https://elka-gemini-v15.review-account.workers.dev@evil.test',
    'http://elka-gemini-v15.review-account.workers.dev',
    'http://127.0.0.1:8765',
  ]) assert.equal(config(relay).relay, '', relay);
});
