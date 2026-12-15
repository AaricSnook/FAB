# Fairly Average Athletes · club feed

A lightweight dashboard for the [Fairly Average Athletes](https://www.strava.com/clubs/2319889) Strava club: headline totals, a sortable activity table, an interactive route map (MapLibre GL) with a heat mode and hotspots, and a leaderboard. It's a static site (Vite + React) that reads one JSON file, `public/data/club.json`.

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/
npm run demo-data    # regenerate the demo dataset
npm run prototype    # single-file build in dist-prototype/ for sharing
```

## Events

Members add events through a Google Form; its responses Sheet is published as CSV, and the hourly workflow turns it into `public/data/events.json` (`scripts/sync-events.mjs`). Without a Sheet, `events.json` is edited by hand. Strava's public API doesn't expose club events.

Each build runs `scripts/build-ics.mjs`, which writes one `.ics` per event plus `club-events.ics` for subscribing. Each event card has:

- **Add to calendar**: Google and Outlook links that open a pre-filled event, and the `.ics` file for Apple Calendar.
- **Share**: a WhatsApp message with the date, meeting point and a link back to `#event-<id>`, or copy the message or link.

On the live site, share links use the site's own address.

## Map

`src/app/MapView.tsx` uses MapLibre GL (the open-source fork of Mapbox GL, same API). The basemap is drawn from `public/data/basemap.json`, which `node scripts/fetch-basemap.mjs` builds from OpenStreetMap (roads, paths, water, woods, place names), so no tile server or API key is needed. To use Mapbox instead, swap `baseStyle()` for a Mapbox style URL plus an access token; the route, heat, hotspot and selection layers stay the same.

Hotspots are computed in the browser: route points are binned into ~400 m cells, each counted once per activity, and the busiest cells at least 2 km apart are shown and named after the nearest road or town.

## Data

- **Demo** (default): `npm run demo-data` writes made-up members and routes, so the UI works before any keys exist. The header shows a "Demo data" badge.
- **Live**: `npm run sync` calls the Strava API (`/clubs/:id` and `/clubs/:id/activities`) and writes the same JSON shape. See *Going live* for the keys it needs.

The Strava club feed has gaps: there are no activity ids, no start dates and no maps, and names come through as "Firstname L.". The sync script stamps each activity with the time it was first seen and keeps those dates across runs, so it should run on a schedule. Routes for the live feed need members to authorise the app individually (OAuth, `activity:read`), after which their activities' `summary_polyline` can be added to the same JSON. Strava's `/segments/explore` endpoint is another source of hotspots for the area.

## Going live

The workflow `.github/workflows/sync-and-deploy.yml` runs hourly (and on every push): it syncs Strava and the events Sheet, commits the data, builds and deploys to GitHub Pages at `https://<owner>.github.io/<repo>/`. Until the secrets below exist it deploys the demo data.

1. **Turn on Pages.** Repository *Settings → Pages → Build and deployment → Source: GitHub Actions*.
2. **Strava.**
   1. At <https://www.strava.com/settings/api> create an app. Any name and website; set *Authorization Callback Domain* to `localhost`.
   2. On your own computer, in a checkout of this repo: `STRAVA_CLIENT_ID=… STRAVA_CLIENT_SECRET=… npm run strava:auth`. Open the link it prints, click *Authorize*, copy the address of the page you land on (it won't load; that's fine) and run the same command again with that address in quotes at the end. It prints your refresh token.
   3. In *Settings → Secrets and variables → Actions*, add `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` and `STRAVA_REFRESH_TOKEN`.
   The account you sign in with must be a member of the club.
3. **Events form.**
   1. Create a Google Form with these questions (the wording only needs to contain the words in bold): **Event title** (short answer), **Sport** (dropdown: Run, Ride, Walk, Hike, Swim, Other), **Date** (date), **Start time** (time), **End time** (time, optional), **Meeting point** (short answer), **Map link** (short answer, optional: a Google Maps link or "lat, lng" so the event gets a pin), **Distance (km)** (optional), **Notes** (paragraph, optional). Don't collect email addresses.
   2. *Responses → Link to Sheets.* In the Sheet, add a column headed **Status**; typing `cancelled` there takes an event down. You can fix typos directly in the Sheet.
   3. *File → Share → Publish to web*, choose the responses sheet and *Comma-separated values (.csv)*, publish, and copy the link. Anyone with that link can read the sheet, so keep it to event details.
   4. Add that link as the secret `EVENTS_CSV_URL`. Times are read as UK time.
4. **Run it.** *Actions → Sync Strava & deploy → Run workflow*. The first run takes a couple of minutes; after that it runs hourly.

About dates: the first sync can't know when existing activities happened, so they have no date and only count toward "All". Activities that appear in later syncs are dated by when the sync first saw them (within the hour). Activities that drop out of Strava's club feed are kept, so all-time totals keep growing. If someone renames an activity after it's been synced, it may be counted twice.

Strava refresh tokens normally stay the same. If the sync log ever warns that Strava issued a new one, replace the `STRAVA_REFRESH_TOKEN` secret.

## Layout

- `src/dot-matrix/`: the dot-matrix engine (canvas) and its React wrapper
- `src/app/`: the dashboard (`App.tsx`, `RouteMap.tsx`, `ActivityTable.tsx`, `lib.ts`)
- `scripts/`: demo-data generator and Strava sync
