# 12th State × FOTC — Road to Charleston

Schedule tracker for 12th State CrossFit teams competing in
[Fittest of the Coast](https://fittestofthecoast.com) — the Coastal Qualifier
(Oct 1–28, 2026) and the Charleston Championship (Jan 15–17, 2027).

**Live:** https://roadtocharleston.com

Served from GitHub Pages on a custom apex domain. Because the site is served from
the domain root rather than `/fotc_12th/`, `vite.config.ts` sets `base: "/"` and
`public/CNAME` pins the domain so it survives redeploys. Changing either will
break asset loading.

## Updating the schedule

Everything on the page comes from one file: **`public/data/schedule.json`**.

Everything except the roster, which comes from the leaderboard (see below).

Edit it on github.com, commit, and the change is live once the deploy finishes.

## The roster and leaderboard places

The roster is **not** edited by hand. It comes from the Competition Corner leaderboard
for the Charleston Championship (event `22915`): every team or individual whose affiliate
looks like "12th State" is listed, with their division, overall place, points and rank on
each workout. Until December 2026 it read the Coastal Qualifier (event `21880`); switch
`eventId` back to see those results.

`npm run standings` reads the leaderboard and writes `public/data/standings.json`
(gitignored). The deploy workflow runs it before the tests and the build, so a schedule
event naming an entrant who has left the leaderboard fails the deploy instead of breaking
the live page. A cron re-deploys
**hourly at :10 past during December and January**, so places lag the leaderboard by at
most about an hour. GitHub often starts scheduled runs a few minutes late. Trigger the workflow by hand from the Actions tab for an
immediate refresh.

The browser cannot read Competition Corner directly — its API sends no CORS headers —
which is why the fetch happens at build time rather than on page load.

Settings live in the `leaderboard` block of `schedule.json`:

```json
"leaderboard": {
  "eventId": 22915,
  "rosterEventId": 21880,
  "include": ["Chalk Dirty"],
  "exclude": ["cc-1585013"]
}
```

`exclude` lists entry ids to leave off the site even though their affiliate says 12th State
(`cc-1585013` is a Kids 10-12 entry that isn't one of ours).

`include` lists entries (exact leaderboard name) registered under another gym that should
still count as ours. Ids are `cc-<participant id>` and stay stable for the season — use them
in an event's `entrants` to tag a championship heat.

Places are blank until FOTC reveals a workout's scores; until then cards say
"Awaiting scores".

The championship leaderboard does not list teammates yet. Until it does, each team's
athletes come from its Coastal Qualifier entry (`rosterEventId`), matched by **captain**:
the qualifier team the captain was on, or if they were on two, the one in the same
division. That holds even for teams renamed since the qualifier (Out Of My Whey is now
30 and my body hurty). Once FOTC lists teammates on the championship leaderboard, those
win automatically. A team whose captain can't be matched shows just the team name.

Each division's **cut line** comes from the same leaderboard (`divisionAdvancingNumbers`
on Competition Corner, e.g. top 57 advance). An entrant at or above a line gets a green ✓
beside their place, in the standings and on their roster card; hover it to see which line.
Some PRO/RX divisions have two lines (PRO and RX) — the check names the higher one cleared.
A tied place like "57T" counts as 57th, so it gets the check.

Click any standings heading to sort by it: Entrant A–Z, or Place, Points and each workout
best-first. Click it again to reverse. Workout columns rank by how far up the division the
rank sits, like Place does. Entrants without a score stay at the bottom either way.

Each team in the standings table has an arrow that opens a row per athlete with their own
result on every workout (the team's place and points stay on the team row). Searching for an
athlete opens their team automatically. Teammates' results stay hidden until the team's score
for that workout is revealed.

### Adding an event

```json
{
  "id": "unique-id",
  "kind": "release",
  "title": "Workout 6 released",
  "start": "2026-10-29T19:00:00-04:00",
  "phase": "qualifier",
  "week": 5,
  "entrants": "all",
  "location": "Online · FOTC YouTube",
  "notes": "Optional detail line.",
  "link": "https://competitioncorner.net/ff/21880/results"
}
```

| Field | Notes |
|---|---|
| `kind` | `release` (cyan) · `due` (coral) · `comp` (white) · `milestone` (grey) |
| `start` | ISO 8601 **with offset**. Eastern is `-04:00` in October, `-05:00` in January |
| `phase` | `qualifier` or `championship` |
| `entrants` | `"all"` for gym-wide, or an array of entrant ids from `standings.json`, like `["cc-1520726"]` |
| `end`, `week`, `location`, `notes`, `link` | All optional |

### If you make a typo

The page shows a red card listing exactly what's wrong and which field it's in,
rather than going blank. Unknown entrant ids, duplicate ids, unparseable dates and
end-before-start are all caught.

## The top link bar

The slim bar above the header comes from the `links` array in `schedule.json`:

```json
"links": [
  { "label": "Rulebook", "url": "https://fittestofthecoast.com/.../Rulebook.pdf" },
  { "label": "Leaderboard", "url": "https://competitioncorner.net/ff/21880/results",
    "note": "soon" }
]
```

`note` is optional and renders as a small cyan tag — use it to flag a link that is not
live yet, and delete it once the link works.

**The rulebook URL is version-stamped** (`..._7.27.2026.pdf`), so it will break when FOTC
reissues the rulebook. Grab the new address from
<https://fittestofthecoast.com/coastal-qualifier/> and paste it in. Remove the whole
`links` array and the bar disappears.

## The filter

The chip row starts with **All · Teams · Individuals**. Choosing Teams or Individuals reveals
that group's divisions after a divider (team divisions drop the repeated "Team" prefix),
ordered by level: RX, Intermediate, Novice, age groups youngest first, then Teen. Choosing a
division keeps its siblings on show and outlines its parent group. Everything is derived from
the leaderboard data, so a new division gets a chip automatically.

Filtering narrows the standings, the roster and the schedule. Gym-wide events (`"entrants": "all"`)
stay visible under every filter, since they apply to everyone.

## The championship weekend

The schedule holds only the championship (Jan 14–17, 2027); the qualifier events were
removed once it ended. Times come from FOTC's
[event overview](https://fittestofthecoast.com/event-overview/) and are projections:
Friday and Saturday individual blocks are tagged to our individuals, Saturday's team block
to every team, and Sunday has one event per team division ending at that division's
projected last heat, with its podium time in the notes.

When FOTC publishes heat sheets, replace those blocks with one event per heat:
`phase: "championship"` and `entrants: ["that-id"]`.

Some Competition Corner division pages say "February 13–15". That's a copy-paste error on
their side: the weekdays match January 15–17.

## Development

```bash
npm install
npm run standings  # fetch the roster and places — the page shows an error without it
npm run dev        # local dev server
npm test           # run the test suite
npm run test:watch
npm run typecheck
npm run lint
npm run build
```

Push to `main` and GitHub Actions runs lint, typecheck and tests before deploying.
A failure blocks the deploy.

## Design notes

- [Design spec](docs/superpowers/specs/2026-08-07-fotc-schedule-tracker-design.md)
- [Visual mockup](docs/superpowers/specs/2026-08-07-schedule-tracker-mockup.html)

### Known assumptions and gaps

- The leaderboard roster differs from the gym's competitor spreadsheet: it includes
  every 12th State registration (51 at last count), not just the people on the sheet.
- For the qualifier, Chalk Dirty and Brenda Mullaney registered under CrossFit EXP and were
  pulled in via `include`. Chalk Dirty registers under 12th State for the championship, but
  stays in `include` so its qualifier entry still supplies its teammates.
- "Places" compare only within a division; the standings table orders entrants by how far
  up their own division they sit.
