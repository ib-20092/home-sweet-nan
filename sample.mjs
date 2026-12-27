// Made-up week for `npm run demo`. The page labels it as a sample.
export function sample(now = Date.now()) {
  const at = (days, hour) => { const d = new Date(now - days * 86_400_000); d.setUTCHours(hour, 20, 0, 0); return d.toISOString(); };
  const e = (type, days, hour, extra = {}) => ({ type, repo: 'sample-grandchild/tea-timer', at: at(days, hour), merged: false, ...extra });
  const o = (number, title, days, pr) => ({ repo: 'sample-grandchild/tea-timer', number, title, pr, url: '#', updated: at(days, 12) });
  return {
    login: 'sample-grandchild',
    events: [
      e('PushEvent', 6, 14), e('PushEvent', 6, 15), e('IssuesEvent', 5, 11), e('PushEvent', 4, 2), e('PushEvent', 4, 3),
      e('PullRequestEvent', 2, 16, { merged: true }), e('IssueCommentEvent', 1, 10), e('WatchEvent', 0, 0, { at: new Date(now - 60_000).toISOString() }),
    ],
    open: [o(12, 'Add biscuit support', 47, true), o(9, 'Timer drifts when laptop sleeps', 31, false), o(4, 'Write the README', 203, false), o(15, 'Dark mode', 3, false)],
    repos: ['sample-grandchild/tea-timer'],
  };
}
