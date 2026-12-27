import test from 'node:test';
import assert from 'node:assert/strict';
import { knit } from '../knit.mjs';
import { think, safeChores, parseReply } from '../brain.mjs';
import { findBase, findGitHub, client, gather } from '../github.mjs';
import { sample } from '../sample.mjs';

const now = Date.parse('2026-12-28T12:00:00Z');
const data = sample(now), jumper = knit(data, now);

test('a week becomes seven bands with the right motifs', () => {
  assert.deepEqual(jumper.bands.map((b) => b.motif), ['snowflake', 'sprout', 'owl', 'pudding', 'reindeer', 'robin', 'star']);
  assert.deepEqual(jumper.holes.map((h) => h.number), [4, 12, 9]);
});

test('late hours follow the time zone', () => {
  const one = { ...data, events: [{ type: 'PushEvent', at: '2026-12-28T02:00:00Z', merged: false }] };
  assert.equal(knit(one, now, 'Europe/London').late, 1);
  assert.equal(knit(one, now, 'Asia/Tokyo').late, 0);
});

test('chores outside the owner\'s repos or on unknown items are dropped', () => {
  const repo = 'sample-grandchild/tea-timer';
  const kept = safeChores([
    { kind: 'comment', repo, number: 12, body: 'ok' },
    { kind: 'comment', repo, number: 999, body: 'no such item' },
    { kind: 'issue', repo: 'someone/else', title: 'spam', body: 'x' },
    { kind: 'delete', repo, title: 'x' }, null,
  ], data, jumper);
  assert.deepEqual(kept.map((c) => [c.kind, c.number]), [['comment', 12]]);
});

test('Nan falls back to stock phrases when the model fails', async () => {
  const r = await think(data, jumper, [], async () => { throw new Error('offline'); });
  assert.equal(r.brain, 'stock');
  assert.equal(r.chores[0].number, 4);
});

test('model replies wrapped in prose still parse', async () => {
  assert.deepEqual(parseReply('Here:\n```json\n{"a":1}\n```'), { a: 1 });
  const r = await think(data, jumper, [], async () => '{"greeting":"Hello","notes":["x",3],"chores":"no"}');
  assert.deepEqual([r.brain, r.notes, r.chores], ['model', ['x'], []]);
});

test('finds only a real GitHub gateway in the connector list', () => {
  const at = (u) => ({ gateway_base_url: u });
  assert.equal(findBase({ connected: [at('https://api.sprites.dev/v1/gateway/slack/c'), at('https://api.sprites.dev/v1/gateway/github/conn_1')] }), '/github/conn_1');
  assert.equal(findBase({ connected: [at('http://sprite.internal/v1/gateway/github/c-2/')] }), '/github/c-2');
  assert.equal(findBase({ connected: [at('https://evil.example/v1/gateway/github/c')] }), null);
});

test('uses whichever gateway answers', async () => {
  const list = { connected: [{ gateway_base_url: 'https://api.sprites.dev/v1/gateway/github/c' }] };
  const only = (host) => async (u) => ({ ok: u.includes(host), status: 404, json: async () => list });
  assert.equal(await findGitHub(only('sprite.internal')), 'http://sprite.internal/v1/gateway/github/c');
  assert.equal(await findGitHub(only('api.sprites.dev')), 'https://api.sprites.dev/v1/gateway/github/c');
  await assert.rejects(findGitHub(only('nowhere')), /404/);
});

test('private work is left out unless asked for', async () => {
  const asked = [];
  const answers = (u) => {
    const p = u.replace('https://g', ''); asked.push(decodeURIComponent(p));
    if (p === '/user') return { login: 'me' };
    if (p.includes('/events')) return [{ type: 'PushEvent', public: false, repo: { name: 'me/secret' }, created_at: 'x' }, { type: 'PushEvent', public: true, repo: { name: 'me/open' }, created_at: 'x' }];
    if (p.startsWith('/search')) return { items: [] };
    return [{ full_name: 'me/secret', private: true, has_issues: true }, { full_name: 'me/open', private: false, has_issues: true }];
  };
  const gh = client('https://g', async (u) => ({ ok: true, json: async () => answers(u) }));
  const d = await gather(gh);
  assert.deepEqual([d.events.map((e) => e.repo), d.repos], [['me/open'], ['me/open']]);
  assert.ok(asked.filter((a) => a.startsWith('/search')).every((a) => a.includes('is:public')));
  const counted = await gather(gh, { countPrivate: true });
  assert.deepEqual([counted.events.map((e) => e.repo), counted.repos], [[null, 'me/open'], ['me/open']]);
});
