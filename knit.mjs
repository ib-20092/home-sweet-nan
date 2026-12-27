// Turns a week of GitHub into a knitting pattern. No model here: the same week always knits the same jumper.
const DAY = 86_400_000;
export const STALE_DAYS = 14;

export const MOTIFS = {
  reindeer: 'a merged pull request',
  snowflake: 'pushes',
  sprout: 'issues opened or closed',
  star: 'stars you gave',
  robin: 'comments and reviews',
  owl: 'work between midnight and 5 AM',
  pudding: 'a quiet day',
};

const hourIn = (iso, tz) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(new Date(iso)));
const dayIn = (ms, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(ms));

function motifFor(events, tz) {
  if (!events.length) return 'pudding';
  if (events.some((e) => e.merged)) return 'reindeer';
  if (events.some((e) => hourIn(e.at, tz) < 5)) return 'owl';
  const count = {};
  for (const e of events) {
    const m = { PushEvent: 'snowflake', CreateEvent: 'snowflake', IssuesEvent: 'sprout', PullRequestEvent: 'sprout', WatchEvent: 'star' }[e.type] ?? 'robin';
    count[m] = (count[m] ?? 0) + 1;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
}

export function knit(data, now = Date.now(), tz = 'Europe/London') {
  const bands = [];
  for (let i = 6; i >= 0; i--) {
    const day = dayIn(now - i * DAY, tz);
    const events = data.events.filter((e) => dayIn(Date.parse(e.at), tz) === day);
    bands.push({ day, motif: motifFor(events, tz), count: events.length, late: events.filter((e) => hourIn(e.at, tz) < 5).length });
  }
  const holes = data.open
    .map((o) => ({ ...o, days: Math.floor((now - Date.parse(o.updated)) / DAY) }))
    .filter((o) => o.days >= STALE_DAYS)
    .sort((a, b) => b.days - a.days);
  const variety = new Set(bands.map((b) => b.motif)).size;
  const late = bands.reduce((n, b) => n + b.late, 0);
  const ugliness = Math.min(100, 20 + variety * 7 + Math.min(late, 5) * 4 + Math.min(holes.length, 6) * 5);
  return { bands, holes, late, ugliness };
}
