import { groupEventsByMonth } from "../domain/group-events";
import type { Individual, ScheduleEvent, Team } from "../types/schedule";

import { EventRow } from "./EventRow";

type Entrant = Pick<Team | Individual, "id" | "name" | "color">;

type ScheduleBoardProps = {
  readonly events: readonly ScheduleEvent[];
  readonly entrants: readonly Entrant[];
  readonly timeZone: string;
};

export const ScheduleBoard = ({ events, entrants, timeZone }: ScheduleBoardProps) => {
  const groups = groupEventsByMonth(events);

  return (
    <section className="section" aria-label="Schedule" id="schedule-board">
      <div className="section__head">
        <h2>The Schedule</h2>
        <p>
          Three days in North Charleston. Individuals compete Friday and Saturday, teams compete
          Saturday and Sunday. Times are FOTC&apos;s projections until heat sheets come out. The
          coloured edge tells you what it is at a glance — cyan for a workout drop, white for the
          competition floor, grey for everything else.
        </p>
      </div>

      {groups.length === 0 && <p className="empty">No events match this filter yet.</p>}

      {groups.map((group) => (
        <div key={group.key}>
          <div className="monthbar">
            <h3>{group.label}</h3>
            <span>
              {group.events.length} {group.events.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          {group.events.map((event) => (
            <EventRow key={event.id} event={event} entrants={entrants} timeZone={timeZone} />
          ))}
        </div>
      ))}
    </section>
  );
};
