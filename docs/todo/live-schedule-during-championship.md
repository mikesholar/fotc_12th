# To do: live "where we are" schedule for the championship weekend

**When:** once FOTC releases the full heat schedule (heat sheets), before Jan 15, 2027.

## What Mike wants

During the weekend, the page shows **every 12th State team's and athlete's event, in
time order**, and follows the clock:

1. The page loads, then **snaps (scrolls) to the current time** in the schedule.
2. It is obvious **where we are right now**: what is on the floor, what just finished, and
   what's next.
3. It keeps updating while the page is open, without a reload.

## What's in place today

- `public/data/schedule.json` has the championship weekend as **projected blocks**, not
  heats: Friday/Saturday individual blocks, a Saturday team block, and one Sunday event per
  team division (ending at the projected last heat, with the podium time in `notes`).
- Events are tagged with entrant ids (`cc-<participant id>`) from the championship
  leaderboard (event `22915`), so filtering by team already works.
- "Next up" (`src/domain/next-event.ts`, `NextUpCard`) already picks the next event by time.
  That's the starting point for "where we are".

## Steps when heat sheets come out

1. Replace the projected blocks with **one event per heat per 12th State entrant**
   (`kind: "comp"`, `phase: "championship"`, `entrants: ["cc-…"]`, real `start` and `end`).
   Same-time heats for different teams stay as separate rows.
2. Add a "now" state to the schedule board: mark heats as done, on the floor (`start` ≤ now <
   `end`), or upcoming.
3. On load during the weekend, scroll to the current/next heat. Respect
   `prefers-reduced-motion`, and don't fight the user if they've already scrolled.
4. Re-render on a timer (e.g. every 30–60 s) so the "now" marker moves.
5. Test first: fake the clock (`vi.useFakeTimers` / `setSystemTime`) and check which heat is
   marked current and that the page lands on it.

## Open questions for Mike

- Show heats from the whole gym in one timeline, or follow the filter? (Assume: follow the
  filter, default All.)
- Outside the weekend, keep today's behaviour (no snapping)?
