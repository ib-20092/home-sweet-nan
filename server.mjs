import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { findGitHub, client, gather } from './github.mjs';
import { knit } from './knit.mjs';
import { think, chat, plainNan, safeChores } from './brain.mjs';
import { sample } from './sample.mjs';

const DEMO = process.env.NAN_DEMO === '1';
const PORT = Number(process.env.PORT ?? 8080);
const TZ = process.env.NAN_TZ ?? 'Europe/London';
const SHOW_PRIVATE = process.env.NAN_SHOW_PRIVATE === '1';
const COUNT_PRIVATE = process.env.NAN_SHOW_PRIVATE === 'count';
const EVERY = 6 * 3_600_000;
const DIR = process.env.NAN_DATA ?? new URL('./data', import.meta.url).pathname;
const FILE = `${DIR}/nan.json`;

await mkdir(DIR, { recursive: true });
let state = DEMO ? {} : await readFile(FILE, 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return {}; throw e; });
state.remembered ??= [];
state.done ??= [];
// Anyone may look at the jumper. Only someone with the key can talk to Nan or let her post.
state.key ??= process.env.NAN_KEY ?? randomBytes(18).toString('base64url');

let saving = Promise.resolve();
const save = () => (saving = saving.catch(() => {}).then(async () => {
  if (DEMO) return;
  await writeFile(`${FILE}.new`, JSON.stringify(state, null, 1), { mode: 0o600 });
  await rename(`${FILE}.new`, FILE);
}));

let gh;
async function github() { return (gh ??= client(await findGitHub())); }

let working = null;
function look() {
  return (working ??= (async () => {
    const data = DEMO ? sample() : await gather(await github(), { showPrivate: SHOW_PRIVATE, countPrivate: COUNT_PRIVATE });
    const jumper = knit(data, Date.now(), TZ);
    let said;
    if (DEMO) { const p = plainNan(data, jumper); said = { ...p, brain: 'stock', chores: safeChores(p.chores, data, jumper) }; }
    else said = await think(data, jumper, state.remembered);
    const chores = said.chores
      .filter((c) => !state.done.some((d) => d.repo === c.repo && d.kind === c.kind && (c.kind === 'comment' ? d.number === c.number : d.title === c.title)))
      .map((c) => ({ id: randomBytes(6).toString('hex'), ...c }));
    Object.assign(state, { login: data.login, jumper, said: { ...said, chores }, looked: new Date().toISOString(), error: null });
    await save();
  })().catch((e) => { state.error = e.message; console.error(e.message); }).finally(() => { working = null; }));
}

function allowed(req) {
  const given = Buffer.from(req.headers['x-nan-key'] ?? ''), want = Buffer.from(state.key);
  return DEMO || (given.length === want.length && timingSafeEqual(given, want));
}

async function body(req) {
  let raw = '';
  for await (const part of req) { raw += part; if (raw.length > 4000) throw new Error('Too long'); }
  return JSON.parse(raw || '{}');
}

const posting = new Set();
async function doChore(id) {
  const chore = state.said?.chores.find((c) => c.id === id);
  if (!chore || posting.has(id)) return { error: 'That job has already gone.' };
  posting.add(id);
  try {
    let url = null;
    if (!DEMO) {
      const call = await github();
      const made = chore.kind === 'comment'
        ? await call(`/repos/${chore.repo}/issues/${chore.number}/comments`, { body: chore.body })
        : await call(`/repos/${chore.repo}/issues`, { title: chore.title, body: chore.body });
      url = made.html_url;
    }
    state.said.chores = state.said.chores.filter((c) => c.id !== id);
    state.done.unshift({ ...chore, url, at: new Date().toISOString() });
    await save();
    return { ok: true, url, demo: DEMO };
  } finally { posting.delete(id); }
}

async function route(req, path) {
  if (req.method === 'GET' && path === '/api/state') {
    const mine = allowed(req);
    if (!state.looked && !state.error) await look();
    return [200, {
      login: state.login, jumper: state.jumper, said: { ...state.said, chores: mine ? state.said?.chores : [] },
      remembered: mine ? state.remembered : [], looked: state.looked, error: state.error, mine, demo: DEMO,
    }];
  }
  if (req.method !== 'POST') return [404, { error: 'Nothing here, love.' }];
  if (!allowed(req)) return [403, { error: "You're not my grandchild. Open the link with your key in it." }];
  if (path === '/api/look') { await look(); return state.error ? [502, { error: state.error }] : [200, { ok: true }]; }
  const input = await body(req);
  if (path === '/api/chore') { const r = await doChore(input.id); return [r.error ? 409 : 200, r]; }
  if (path === '/api/skip') {
    const chore = state.said?.chores.find((c) => c.id === input.id);
    if (chore) { state.said.chores = state.said.chores.filter((c) => c !== chore); state.done.unshift({ ...chore, skipped: true }); await save(); }
    return [200, { ok: true }];
  }
  if (path === '/api/chat') {
    if (DEMO) return [200, { say: 'This is only my sample jumper, so I can’t chat. Put me on a Sprite and I’ll talk your ear off.' }];
    if (typeof input.text !== 'string' || !input.text.trim()) return [400, { error: 'Speak up, love.' }];
    if (!state.jumper) return [409, { error: 'Let me see your GitHub first.' }];
    const r = await chat(input.text.slice(0, 1000), state);
    if (r.remember) { state.remembered = [...state.remembered, r.remember].slice(-30); await save(); }
    return [200, r];
  }
  if (path === '/api/forget') { state.remembered = state.remembered.filter((m) => m !== input.text); await save(); return [200, { ok: true }]; }
  return [404, { error: 'Nothing here, love.' }];
}

const PAGES = { '/': ['index.html', 'text/html'], '/jumper.js': ['jumper.js', 'text/javascript'] };

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://nan').pathname;
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  try {
    if (req.method === 'GET' && Object.hasOwn(PAGES, path)) {
      const [file, type] = PAGES[path];
      res.writeHead(200, { 'content-type': `${type}; charset=utf-8` });
      return res.end(await readFile(new URL(`./public/${file}`, import.meta.url)));
    }
    const [status, out] = await route(req, path);
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(out));
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'I dropped a stitch. Try again in a minute.' }));
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Nan is in on port ${PORT}.${DEMO ? ' Sample jumper.' : ` Your own link ends with /#key=${state.key}`}`);
  // Services start again whenever the Sprite wakes, so a stale jumper is redone on waking.
  const stale = () => !state.looked || Date.now() - Date.parse(state.looked) > EVERY;
  if (stale()) look();
  setInterval(() => stale() && look(), 60_000);
});
