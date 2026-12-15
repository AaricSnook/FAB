import type { ReactNode } from 'react';
import { Counter } from './Counter';
import { Icon, type IconName } from './Icons';
import { type Activity, sportGroup, totals } from './lib';

/* Community milestones: cumulative, all-time, the club as one team. */

interface Mark { name: string; value: number; done?: string; }

const EARTH_KM = 40075;

// Distances in km (approximate, well-known figures).
const JOURNEYS: Mark[] = [
  { name: 'the Channel crossing', value: 33, done: 'across the Channel' },
  { name: 'London to Paris', value: 460, done: 'London to Paris' },
  { name: "Land's End to John o' Groats", value: 1407, done: "Land's End to John o' Groats" },
  { name: 'a whole Tour de France', value: 3400, done: 'a whole Tour de France' },
  { name: 'London to New York', value: 5570, done: 'London to New York' },
  { name: 'around the Earth', value: EARTH_KM, done: 'around the Earth' },
  { name: 'the Moon', value: 384400 },
];

// Heights in metres.
const CLIMBS: Mark[] = [
  { name: 'Ben Nevis', value: 1345, done: 'up Ben Nevis' },
  { name: 'Mont Blanc', value: 4806, done: 'up Mont Blanc' },
  { name: 'Kilimanjaro', value: 5895, done: 'up Kilimanjaro' },
  { name: 'Everest', value: 8849, done: 'up Everest' },
  { name: 'a jet’s cruising height', value: 11000, done: 'to a jet’s cruising height' },
  { name: 'the edge of space', value: 100000, done: 'to the edge of space' },
];

function ladder(total: number, marks: Mark[]) {
  const done = [...marks].reverse().find((m) => total >= m.value) ?? null;
  const next = marks.find((m) => total < m.value) ?? null;
  return { done, next, pct: next ? total / next.value : 1 };
}

const times = (n: number) => (n < 1.05 ? 'once' : n < 1.95 ? `${n.toFixed(1)} times` : n < 2.5 ? 'twice' : `${Math.floor(n)} times`);

export function Together({ activities }: { activities: Activity[] }) {
  const t = totals(activities);
  const kmTotal = t.distance / 1000;
  const earth = kmTotal / EARTH_KM;
  const trip = ladder(kmTotal, JOURNEYS);
  const climb = ladder(t.elevation, CLIMBS);
  const runKm = activities.filter((a) => sportGroup(a.sport) === 'Run').reduce((s, a) => s + a.distance, 0) / 1000;
  const marathons = runKm / 42.195;
  const days = t.time / 86400;
  const pctEarth = earth * 100;
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <section className="panel together" aria-labelledby="tg-title">
      <div className="tg-hero">
        <svg className="tg-ring" viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r={R} className="tg-track" />
          <circle cx="60" cy="60" r={R} className="tg-arc" style={{ strokeDasharray: `${C * Math.min(1, earth)} ${C}` }} />
          <circle cx="60" cy="60" r="30" className="tg-globe" />
          <path d="M30 60h60M60 30c-12 9-12 51 0 60M60 30c12 9 12 51 0 60" className="tg-globe" />
        </svg>
        <div>
          <p className="eyebrow" id="tg-title">
            <Icon name="together" />
            Together, all time
          </p>
          <p className="tg-line">
            You’ve travelled{' '}
            <span className="tg-big">
              <Counter value={pctEarth >= 100 ? earth : pctEarth} decimals={pctEarth >= 100 ? 2 : 1} />
              <span className="tg-unit">{pctEarth >= 100 ? '×' : '%'}</span>
            </span>{' '}
            of the way around the Earth.
          </p>
          <p className="tg-sub muted">
            {Math.round(kmTotal).toLocaleString('en-GB')} of {EARTH_KM.toLocaleString('en-GB')} km, between {t.athletes} of you.
          </p>
        </div>
      </div>

      <ul className="tg-marks">
        <Milestone
          icon="distance" label="Distance"
          headline={trip.done ? <>That’s {trip.done.done ?? trip.done.name} {times(kmTotal / trip.done.value)}.</> : <>Warming up.</>}
          next={trip.next && `Next: ${trip.next.name} · ${Math.round(trip.pct * 100)}%`}
          pct={trip.pct}
        />
        <Milestone
          icon="climbing" label="Climbing"
          headline={climb.done ? <>You’ve climbed {climb.done.done ?? climb.done.name} {times(t.elevation / climb.done.value)}.</> : <>Every hill counts.</>}
          next={climb.next && `Next: ${climb.next.name} · ${Math.round(climb.pct * 100)}%`}
          pct={climb.pct}
        />
        <Milestone
          icon="medal" label="Running"
          headline={marathons >= 1 ? <>{Math.floor(marathons)} marathons’ worth of running.</> : <>The first marathon is on its way.</>}
          next={`Next: marathon ${Math.floor(marathons) + 1} · ${Math.round((marathons % 1) * 100)}%`}
          pct={marathons % 1}
        />
        <Milestone
          icon="hourglass" label="Time on the move"
          headline={<>{days >= 1 ? `${days.toFixed(1)} days` : `${Math.round(t.time / 3600)} hours`} spent moving, together.</>}
          next={`${Math.round(t.count).toLocaleString('en-GB')} activities logged`}
          pct={null}
        />
      </ul>
    </section>
  );
}

function Milestone({ icon, label, headline, next, pct }: { icon: IconName; label: string; headline: ReactNode; next: string | null; pct: number | null }) {
  return (
    <li className="tg-mark">
      <span className="eyebrow small-eyebrow">
        <Icon name={icon} />
        {label}
      </span>
      <span className="tg-head">{headline}</span>
      {pct != null && (
        <span className="tg-bar" aria-hidden>
          <span style={{ width: `${Math.max(2, pct * 100)}%` }} />
        </span>
      )}
      {next && <span className="tg-next muted">{next}</span>}
    </li>
  );
}
