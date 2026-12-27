// Everything Nan knows about GitHub comes through the Sprites connector.
// There is no token in this app: the gateway recognises the Sprite and adds the credential.
const GATEWAY = 'https://api.sprites.dev/v1/gateway';

export async function findGitHub(fetcher = fetch) {
  if (process.env.NAN_GITHUB_GATEWAY) return process.env.NAN_GITHUB_GATEWAY.replace(/\/$/, '');
  const res = await fetcher(`${GATEWAY}/list`);
  if (!res.ok) throw new Error(`Connector list answered ${res.status}. Is Nan running inside a Sprite?`);
  const base = findBase(await res.json());
  if (!base) throw new Error('No GitHub connector is ready. Add one in the Sprites dashboard and allow this Sprite to use it.');
  return base.replace(/\/$/, '');
}

// The list groups connectors by state, so look for any connected GitHub base URL in it.
export function findBase(node) {
  if (Array.isArray(node)) {
    for (const n of node) { const hit = findBase(n); if (hit) return hit; }
  } else if (node && typeof node === 'object') {
    const url = node.gateway_base_url;
    if (typeof url === 'string' && /^https:\/\/api\.sprites\.dev\/v1\/gateway\/github(\/|$)/.test(url)) return url;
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

export async function gather(gh, { showPrivate = false } = {}) {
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
    events: events.filter((e) => showPrivate || e.public).map((e) => ({
      type: e.type, repo: e.repo.name, at: e.created_at,
      action: e.payload?.action, merged: e.payload?.action === 'merged' || Boolean(e.payload?.pull_request?.merged),
    })),
    open: [...prs.items, ...issues.items].map(item),
    repos: repos.filter((r) => (showPrivate || !r.private) && !r.archived && r.has_issues).map((r) => r.full_name),
  };
}
