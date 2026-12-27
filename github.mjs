// Everything Nan knows about GitHub comes through the Sprites connector.
// There is no token in this app: the gateway recognises the Sprite and adds the credential.
// Sprites answer on the internal address. The public one is kept as a second try.
const GATEWAYS = ['http://sprite.internal/v1/gateway', 'https://api.sprites.dev/v1/gateway'];

export async function findGitHub(fetcher = fetch) {
  if (process.env.NAN_GITHUB_GATEWAY) return process.env.NAN_GITHUB_GATEWAY.replace(/\/$/, '');
  let problem;
  for (const gateway of GATEWAYS) {
    try {
      const res = await fetcher(`${gateway}/list`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`Connector list answered ${res.status}. Is Nan running inside a Sprite?`);
      const path = findBase(await res.json());
      if (!path) throw new Error('No GitHub connector is ready. Add one in the Sprites dashboard and allow this Sprite to use it.');
      return gateway + path;
    } catch (e) { problem ??= e; }
  }
  throw problem;
}

// The list groups connectors by state, so look for any connected GitHub base URL in it.
// Only its path is used, on whichever gateway gave us the list.
export function findBase(node) {
  if (Array.isArray(node)) {
    for (const n of node) { const hit = findBase(n); if (hit) return hit; }
  } else if (node && typeof node === 'object') {
    const url = node.gateway_base_url;
    const path = typeof url === 'string' && url.match(/^https?:\/\/(?:api\.sprites\.dev|sprite\.internal)\/v1\/gateway(\/github(?:\/[\w-]+)?)\/?$/)?.[1];
    if (path) return path;
    return findBase(Object.values(node));
  }
  return null;
}

export function client(base, fetcher = fetch) {
  return async (path, body) => {
    const res = await fetcher(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { accept: 'application/vnd.github+json', ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path.split('?')[0]}`);
    return res.json();
  };
}

export async function gather(gh, { showPrivate = false, countPrivate = false } = {}) {
  const me = await gh('/user');
  const vis = showPrivate ? '' : ' is:public';
  const search = (q) => gh(`/search/issues?per_page=50&sort=updated&order=asc&q=${encodeURIComponent(q + vis)}`);
  const [events, prs, issues, repos] = await Promise.all([
    gh(`/users/${me.login}/events?per_page=100`),
    search(`author:${me.login} is:pr is:open archived:false`),
    search(`user:${me.login} is:issue is:open archived:false`),
    gh('/user/repos?affiliation=owner&sort=pushed&per_page=50'),
  ]);
  const item = (i) => ({
    repo: i.repository_url.split('/repos/')[1], number: i.number, title: i.title,
    url: i.html_url, updated: i.updated_at, pr: Boolean(i.pull_request),
  });
  return {
    login: me.login,
    events: events.filter((e) => showPrivate || countPrivate || e.public).map((e) => ({
      // Counted private work keeps its kind and time, never its name.
      type: e.type, repo: showPrivate || e.public ? e.repo.name : null, at: e.created_at,
      action: e.payload?.action, merged: e.payload?.action === 'merged' || Boolean(e.payload?.pull_request?.merged),
    })),
    open: [...prs.items, ...issues.items].map(item),
    repos: repos.filter((r) => (showPrivate || !r.private) && !r.archived && r.has_issues).map((r) => r.full_name),
  };
}
