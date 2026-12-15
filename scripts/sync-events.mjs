// Reads club events from a Google Sheet (filled by a Google Form) and writes
// public/data/events.json in the shape the dashboard reads.
//
// Env:
//   EVENTS_CSV_URL – the Sheet's "Publish to web" CSV link
//                    (File → Share → Publish to web → the responses sheet → CSV)
//   SITE_URL       – the dashboard's public address, used in share links (optional)
//
// Columns are matched by their heading, so the Form's question titles only need
// to contain these words (case doesn't matter):
//   title · sport · date · start · end · meeting point / where · map link · distance · notes · status
// Put "hide" or "cancelled" in a Status column to take an event down.
// Times are UK local time (Europe/London).
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../public/data/events.json', import.meta.url);
const { EVENTS_CSV_URL, SITE_URL } = process.env;
const TZ = 'Europe/London';

const previous = (() => {
  try {
    return JSON.parse(readFileSync(OUT, 'utf8'));
  } catch {
    return {};
  }
})();

/* ---------- CSV ---------- */

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim()));
}

/* ---------- columns ---------- */

const COLUMNS = {
  timestamp: /timestamp/i,
  status: /status|hide|cancel/i,
  mapLink: /map\s*link|google\s*maps|\bpin\b|\blink\b/i,
  title: /title|event name|name of|^event$/i,
  sport: /sport|activity type|^type/i,
  date: /^date|\bdate\b|\bday\b/i,
  start: /start|meet(ing)? time|^time$/i,
  end: /\bend\b|finish/i,
  location: /meet|where|location|place|start point/i,
  distance: /distance|\bkm\b/i,
  notes: /note|detail|description|info/i,
};

function columnIndex(headers) {
  const idx = {};
  const taken = new Set();
  for (const [key, re] of Object.entries(COLUMNS)) {
    const i = headers.findIndex((h, j) => !taken.has(j) && re.test(h.trim()));
    if (i >= 0) (idx[key] = i), taken.add(i);
  }
  return idx;
}

/* ---------- values ---------- */

function parseDate(s) {
  s = s.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return [+m[1], +m[2], +m[3]];
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); // UK order: day/month/year
  if (m) return [m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]];
  const d = new Date(s);
  return isNaN(d) ? null : [d.getFullYear(), d.getMonth() + 1, d.getDate()];
}

function parseTime(s) {
  const m = s.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm)?/i);
  if (!m) return null;
  let h = +m[1];
  const min = +(m[2] ?? 0);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  return h < 24 && min < 60 ? [h, min] : null;
}

/** Minutes the zone is ahead of UTC at instant `t`. */
function offsetAt(t) {
  const name = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(t).find((p) => p.type === 'timeZoneName').value;
  const m = name.match(/([+-])(\d{2}):?(\d{2})?/);
  return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] ?? 0)) : 0;
}

/** ISO string with offset for a UK wall-clock time. */
function localIso([y, mo, d], [h, mi]) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let off = offsetAt(guess - offsetAt(guess) * 60000);
  const sign = off < 0 ? '-' : '+';
  const a = Math.abs(off);
  const pad = (n) => String(n).padStart(2, '0');
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

function sport(s) {
  const t = s.toLowerCase();
  if (/ride|cycl|bike|gravel|mtb/.test(t)) return 'Ride';
  if (/trail/.test(t)) return 'TrailRun';
  if (/run|parkrun|jog/.test(t)) return 'Run';
  if (/hike/.test(t)) return 'Hike';
  if (/walk/.test(t)) return 'Walk';
  if (/swim/.test(t)) return 'Swim';
  return s.trim() || 'Other';
}

function coordsIn(text) {
  const pats = [/@(-?\d+\.\d+),(-?\d+\.\d+)/, /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i, /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/];
  for (const re of pats) {
    const m = text.match(re);
    if (m) return { lat: +m[1], lng: +m[2] };
  }
  return null;
}

/** Coordinates from a pasted Google Maps link or "lat, lng". Short links are followed. */
async function locate(link) {
  if (!link?.trim()) return null;
  const direct = coordsIn(link);
  if (direct) return direct;
  if (!/^https?:\/\//i.test(link.trim())) return null;
  try {
    const res = await fetch(link.trim(), { redirect: 'follow', signal: AbortSignal.timeout(8000) });
    return coordsIn(decodeURIComponent(res.url)) ?? coordsIn(await res.text());
  } catch {
    return null;
  }
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';

/* ---------- main ---------- */

async function main() {
  if (!EVENTS_CSV_URL) {
    console.log('No EVENTS_CSV_URL set; leaving events.json as it is.');
    if (SITE_URL) writeFileSync(OUT, JSON.stringify({ ...previous, siteUrl: SITE_URL }, null, 2) + '\n');
    return;
  }
  const res = await fetch(EVENTS_CSV_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Fetching the events sheet failed: ${res.status}`);
  const [headers, ...rows] = parseCsv(await res.text());
  if (!headers) throw new Error('The events sheet is empty.');
  const col = columnIndex(headers);
  for (const need of ['title', 'date', 'start']) if (col[need] == null) throw new Error(`The events sheet needs a "${need}" column. Found: ${headers.join(', ')}`);
  const get = (r, k) => (col[k] == null ? '' : (r[col[k]] ?? '').trim());

  const events = [];
  const ids = new Map();
  const skipped = [];
  for (const [n, r] of rows.entries()) {
    const line = n + 2;
    if (/hide|cancel|delete|remove/i.test(get(r, 'status'))) continue;
    const title = get(r, 'title');
    const date = parseDate(get(r, 'date'));
    const start = parseTime(get(r, 'start'));
    if (!title || !date || !start) {
      skipped.push(`row ${line} (${title || 'no title'}): needs a title, date and start time`);
      continue;
    }
    let end = parseTime(get(r, 'end'));
    const startIso = localIso(date, start);
    let endIso;
    if (end && end[0] * 60 + end[1] > start[0] * 60 + start[1]) endIso = localIso(date, end);
    else endIso = new Date(Date.parse(startIso) + 90 * 60000).toISOString().replace('.000Z', '+00:00');

    const where = get(r, 'location');
    const pin = await locate(get(r, 'mapLink'));
    const km = parseFloat(get(r, 'distance').replace(',', '.'));
    const base = `${slug(title)}-${startIso.slice(0, 10)}`;
    const k = ids.get(base) ?? 0;
    ids.set(base, k + 1);

    events.push({
      id: k ? `${base}-${k + 1}` : base,
      title,
      sport: sport(get(r, 'sport')),
      start: startIso,
      end: endIso,
      ...(where || pin ? { location: { name: where || 'Meeting point', ...(pin ?? {}) } } : {}),
      ...(get(r, 'notes') ? { description: get(r, 'notes') } : {}),
      ...(km > 0 ? { distance: Math.round(km * 1000) } : {}),
    });
  }
  events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  const out = {
    note: 'Generated from the club events Google Sheet by scripts/sync-events.mjs. Edit the Sheet, not this file.',
    siteUrl: SITE_URL || previous.siteUrl,
    events,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(`Wrote ${events.length} events.`);
  for (const s of skipped) console.warn(`Skipped ${s}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
