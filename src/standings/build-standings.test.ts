import { describe, expect, it } from "vitest";
import { buildStandings, readLeaderboardConfig, type StandingsFile } from "./build-standings";
import {
  getMockRawDivisionTab,
  getMockRawIndividualTab,
  getMockRawLeaderboardIndividual,
  getMockRawLeaderboardTeam,
  getMockRawWorkout,
  getMockRawWorkoutScore,
} from "../test/leaderboard-factories";

const FETCHED_AT = "2026-10-08T12:00:00.000Z";

const build = (tabs: readonly unknown[], include: readonly string[] = []): StandingsFile => {
  const result = buildStandings({ tabs, include, fetchedAt: FETCHED_AT });
  if (!result.ok) throw new Error(result.errors.join("\n"));
  return result.value;
};

describe("Building the roster from the leaderboard", () => {
  it("lists 12th State teams with their athletes and division", () => {
    const standings = build([getMockRawDivisionTab()]);

    expect(standings.teams).toEqual([
      expect.objectContaining({
        id: "cc-1600001",
        name: "Hold the Line",
        division: "Team Novice Co-Ed",
        athletes: ["Jordan Reese", "Morgan Cade"],
      }),
    ]);
    expect(standings.individuals).toEqual([]);
  });

  it("lists 12th State individuals separately from teams", () => {
    const standings = build([getMockRawIndividualTab()]);

    expect(standings.individuals).toEqual([
      expect.objectContaining({ id: "cc-1500001", name: "Jamie Fox", division: "Novice Male" }),
    ]);
    expect(standings.teams).toEqual([]);
  });

  it("leaves out athletes from other gyms", () => {
    const standings = build([
      getMockRawIndividualTab({
        athletes: [getMockRawLeaderboardIndividual({ affiliate: "CROSSFIT LOWCO" })],
      }),
    ]);

    expect(standings.individuals).toEqual([]);
  });

  it("recognises the gym however the athlete spelled it", () => {
    const spellings = ["12TH STATE", "12TH STATE CROSFIT", "12th State CrossFit"];
    const standings = build([
      getMockRawIndividualTab({
        athletes: spellings.map((affiliate, i) =>
          getMockRawLeaderboardIndividual({ affiliate, ptcpID: String(i), name: `Athlete ${i}` }),
        ),
      }),
    ]);

    expect(standings.individuals).toHaveLength(3);
  });

  it("includes entries registered under another gym when named in the include list", () => {
    const standings = build(
      [
        getMockRawDivisionTab({
          athletes: [getMockRawLeaderboardTeam({ name: "Chalk Dirty", affiliate: "CROSSFIT EXP" })],
        }),
      ],
      ["Chalk Dirty"],
    );

    expect(standings.teams.map((team) => team.name)).toEqual(["Chalk Dirty"]);
  });

  it("lists an entrant once even when two leaderboard tabs share a division", () => {
    const standings = build([getMockRawIndividualTab(), getMockRawIndividualTab()]);

    expect(standings.individuals).toHaveLength(1);
  });

  it("tidies stray spaces in division names", () => {
    const standings = build([
      getMockRawDivisionTab({
        scoringGroup: { divisionId: 147831, caption: "Team 55+  Co-Ed ", team: true },
      }),
    ]);

    expect(standings.teams[0]?.division).toBe("Team 55+ Co-Ed");
  });

  it("gives every entrant a distinct colour", () => {
    const standings = build([
      getMockRawIndividualTab({
        athletes: [0, 1, 2].map((i) =>
          getMockRawLeaderboardIndividual({ ptcpID: String(i), name: `Athlete ${i}` }),
        ),
      }),
    ]);

    const colors = standings.individuals.map((individual) => individual.color);
    expect(new Set(colors).size).toBe(3);
    colors.forEach((color) => expect(color).toMatch(/^#[0-9A-F]{6}$/i));
  });

  it("stamps when the leaderboard was read", () => {
    expect(build([getMockRawDivisionTab()]).updatedAt).toBe(FETCHED_AT);
  });
});

describe("Reading places from the leaderboard", () => {
  it("records overall place out of the whole division, with points", () => {
    const others = [1, 2, 3].map((i) =>
      getMockRawLeaderboardTeam({ ptcpID: `other-${i}`, affiliate: "ELSEWHERE" }),
    );
    const standings = build([
      getMockRawDivisionTab({
        athletes: [getMockRawLeaderboardTeam({ place: "3", totalPoints: "12" }), ...others],
      }),
    ]);

    expect(standings.teams[0]?.standing).toEqual(
      expect.objectContaining({ place: 3, fieldSize: 4, points: 12 }),
    );
  });

  it("has no place before any scores are revealed", () => {
    const standings = build([getMockRawDivisionTab()]);

    expect(standings.teams[0]?.standing).toEqual(
      expect.objectContaining({ place: undefined, fieldSize: 1 }),
    );
  });

  it("records the rank and score on each announced workout", () => {
    const standings = build([
      getMockRawDivisionTab({
        workouts: [
          getMockRawWorkout(),
          getMockRawWorkout({ id: 132613, key: "workout_132613", name: "To Be Announced", showDetails: false }),
        ],
        athletes: [
          getMockRawLeaderboardTeam({
            place: "5",
            workoutScores: {
              workout_132104: getMockRawWorkoutScore({ rank: "5", res: "212 reps" }),
              workout_132613: getMockRawWorkoutScore({ workoutId: 132613 }),
            },
          }),
        ],
      }),
    ]);

    expect(standings.teams[0]?.standing?.workouts).toEqual([
      { name: "Workout 1", rank: 5, result: "212 reps" },
    ]);
  });

  it("reads a workout rank Competition Corner sends only as its inner rank value", () => {
    const standings = build([
      getMockRawDivisionTab({
        athletes: [
          getMockRawLeaderboardTeam({
            place: "54",
            workoutScores: {
              workout_132104: getMockRawWorkoutScore({
                points: "54",
                rank: "",
                rankInnerValue: 54,
                res: "998",
              }),
            },
          }),
        ],
      }),
    ]);

    expect(standings.teams[0]?.standing?.workouts).toEqual([
      { name: "Workout 1", rank: 54, result: "998" },
    ]);
  });

  it("records each teammate's own result on every revealed workout", () => {
    const revealed = (res: string) =>
      getMockRawWorkoutScore({ res, hasHiddenResult: false });
    const standings = build([
      getMockRawDivisionTab({
        athletes: [
          getMockRawLeaderboardTeam({
            place: "54",
            workoutScores: {
              workout_132104: getMockRawWorkoutScore({ rankInnerValue: 54, res: "998" }),
            },
            teammates: [
              { athleteName: "Mike Sholar", workoutScores: { workout_132104: revealed("508") } },
              { athleteName: "Caroline Ortiz-Deaton", workoutScores: { workout_132104: revealed("490") } },
            ],
          }),
        ],
      }),
    ]);

    expect(standings.teams[0]?.standing?.athleteResults).toEqual([
      { name: "Mike Sholar", workouts: [{ name: "Workout 1", result: "508" }] },
      { name: "Caroline Ortiz-Deaton", workouts: [{ name: "Workout 1", result: "490" }] },
    ]);
  });

  it("keeps teammates' results hidden until the team's score is revealed", () => {
    const standings = build([
      getMockRawDivisionTab({
        athletes: [
          getMockRawLeaderboardTeam({
            teammates: [
              { athleteName: "Mike Sholar", workoutScores: { workout_132104: getMockRawWorkoutScore() } },
            ],
          }),
        ],
      }),
    ]);

    expect(standings.teams[0]?.standing?.athleteResults).toEqual([
      { name: "Mike Sholar", workouts: [{ name: "Workout 1", result: undefined }] },
    ]);
  });

  it("has no per-athlete results for an individual", () => {
    const standings = build([getMockRawIndividualTab()]);

    expect(standings.individuals[0]?.standing?.athleteResults).toEqual([]);
  });

  it("leaves a workout unranked until its score is revealed", () => {
    const standings = build([getMockRawDivisionTab()]);

    expect(standings.teams[0]?.standing?.workouts).toEqual([
      { name: "Workout 1", rank: undefined, result: undefined },
    ]);
  });

  it("records the division's cut lines, closest to the top first", () => {
    const standings = build([
      getMockRawDivisionTab({
        scoringGroup: {
          divisionId: 147111,
          caption: "Team PRO/RX Men",
          team: true,
          divisionAdvancingNumbers: {
            "57": "Advance to RX division ",
            "19": "Advance to PRO division.",
          },
        },
      }),
    ]);

    expect(standings.teams[0]?.standing?.cutLines).toEqual([
      { place: 19, label: "Advance to PRO division." },
      { place: 57, label: "Advance to RX division" },
    ]);
  });

  it("has no cut lines when the division does not publish one", () => {
    const standings = build([getMockRawDivisionTab()]);

    expect(standings.teams[0]?.standing?.cutLines).toEqual([]);
  });

  it("reads tied places like '4T' as fourth", () => {
    const standings = build([
      getMockRawDivisionTab({ athletes: [getMockRawLeaderboardTeam({ place: "4T" })] }),
    ]);

    expect(standings.teams[0]?.standing?.place).toBe(4);
  });
});

describe("Leaving out entries that are not really ours", () => {
  it("drops an entry whose id is in the exclude list", () => {
    const result = buildStandings({
      tabs: [
        getMockRawIndividualTab({
          athletes: [
            getMockRawLeaderboardIndividual({ name: "Dale Quirke", ptcpID: "1585013" }),
            getMockRawLeaderboardIndividual(),
          ],
        }),
      ],
      include: [],
      exclude: ["cc-1585013"],
      fetchedAt: FETCHED_AT,
    });

    expect(result.ok && result.value.individuals.map((entrant) => entrant.name)).toEqual([
      "Jamie Fox",
    ]);
  });
});

describe("Filling championship teammates from the qualifier", () => {
  const buildChampionship = (
    tabs: readonly unknown[],
    rosterTabs: readonly unknown[],
  ): StandingsFile => {
    const result = buildStandings({ tabs, rosterTabs, include: [], fetchedAt: FETCHED_AT });
    if (!result.ok) throw new Error(result.errors.join("\n"));
    return result.value;
  };

  const championshipTeam = (overrides?: Record<string, unknown>): unknown =>
    getMockRawDivisionTab({
      athletes: [
        getMockRawLeaderboardTeam({
          name: "Scaled and Confused",
          ptcpID: "1700001",
          teammates: null,
          ...overrides,
        }),
      ],
    });

  it("lists a team's qualifier athletes, found by captain, while the championship lists none", () => {
    const standings = buildChampionship([championshipTeam()], [getMockRawDivisionTab()]);

    expect(standings.teams).toEqual([
      expect.objectContaining({
        id: "cc-1700001",
        name: "Scaled and Confused",
        athletes: ["Jordan Reese", "Morgan Cade"],
      }),
    ]);
  });

  it("picks the captain's qualifier team in the championship division when they were on two", () => {
    const otherDivision = getMockRawDivisionTab({
      scoringGroup: { divisionId: 147200, caption: "Team 45+ Co-Ed", team: true },
      athletes: [
        getMockRawLeaderboardTeam({
          name: "Masters Squad",
          ptcpID: "1600002",
          teammates: [{ athleteName: "Jordan Reese" }, { athleteName: "Casey Lin" }],
        }),
      ],
    });

    const standings = buildChampionship(
      [championshipTeam()],
      [otherDivision, getMockRawDivisionTab()],
    );

    expect(standings.teams[0]?.athletes).toEqual(["Jordan Reese", "Morgan Cade"]);
  });

  const qualifierTeam = (division: string, name: string, mate: string): unknown =>
    getMockRawDivisionTab({
      scoringGroup: { divisionId: 147300, caption: division, team: true },
      athletes: [
        getMockRawLeaderboardTeam({
          name,
          ptcpID: name,
          teammates: [{ athleteName: "Jordan Reese" }, { athleteName: mate }],
        }),
      ],
    });

  it("matches a division however its spacing differs between the two leaderboards", () => {
    const championship = getMockRawDivisionTab({
      scoringGroup: { divisionId: 154000, caption: "Team 55 + Co-Ed", team: true },
      athletes: [getMockRawLeaderboardTeam({ ptcpID: "1700001", teammates: null })],
    });

    const standings = buildChampionship(
      [championship],
      [
        qualifierTeam("Team 45+ Co-Ed", "Masters Squad", "Casey Lin"),
        qualifierTeam("Team 55+ Co-Ed", "Chalk Dirty", "Pat Gray"),
      ],
    );

    expect(standings.teams[0]?.athletes).toEqual(["Jordan Reese", "Pat Gray"]);
  });

  it("shows just the team name when the captain was on two teams in other divisions", () => {
    const standings = buildChampionship(
      [championshipTeam()],
      [
        qualifierTeam("Team 45+ Co-Ed", "Masters Squad", "Casey Lin"),
        qualifierTeam("Team RX Co-Ed", "Rx Squad", "Pat Gray"),
      ],
    );

    expect(standings.teams[0]?.athletes).toEqual(["Scaled and Confused"]);
  });

  it("finds the captain's qualifier team even when it was listed under another gym", () => {
    const qualifier = getMockRawDivisionTab({
      athletes: [
        getMockRawLeaderboardTeam({
          name: "TikTok and Tick Tock",
          affiliate: "THE PIGNATIELLO METHOD",
          teammates: [{ athleteName: "Jordan Reese" }, { athleteName: "Addison Woosley" }],
        }),
      ],
    });

    const standings = buildChampionship([championshipTeam()], [qualifier]);

    expect(standings.teams[0]?.athletes).toEqual(["Jordan Reese", "Addison Woosley"]);
  });

  it("shows just the team name when no qualifier team had the captain", () => {
    const standings = buildChampionship(
      [championshipTeam({ firstName: "Riley", lastName: "Hart" })],
      [getMockRawDivisionTab()],
    );

    expect(standings.teams[0]?.athletes).toEqual(["Scaled and Confused"]);
  });

  it("uses the championship's own teammates once FOTC lists them", () => {
    const standings = buildChampionship(
      [championshipTeam({ teammates: [{ athleteName: "Jordan Reese" }, { athleteName: "Sam Ortiz" }] })],
      [getMockRawDivisionTab()],
    );

    expect(standings.teams[0]?.athletes).toEqual(["Jordan Reese", "Sam Ortiz"]);
  });
});

describe("Rejecting a leaderboard we cannot read", () => {
  it("explains which tab is malformed rather than writing a broken file", () => {
    const result = buildStandings({
      tabs: [getMockRawDivisionTab({ athletes: "nope" })],
      include: [],
      fetchedAt: FETCHED_AT,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join(" ")).toMatch(/Team Novice Co-Ed.*athletes/);
  });
});

describe("Reading the leaderboard settings from schedule.json", () => {
  it("reads the event id and the extra entrants to include", () => {
    const result = readLeaderboardConfig({
      leaderboard: { eventId: 21880, include: ["Chalk Dirty"] },
    });

    expect(result).toEqual({ ok: true, value: { eventId: 21880, include: ["Chalk Dirty"] } });
  });

  it("treats a missing include list as nobody extra", () => {
    const result = readLeaderboardConfig({ leaderboard: { eventId: 21880 } });

    expect(result).toEqual({ ok: true, value: { eventId: 21880, include: [] } });
  });

  it("reads the event whose teams supply teammates the leaderboard has not listed yet", () => {
    const result = readLeaderboardConfig({
      leaderboard: { eventId: 22915, rosterEventId: 21880, include: [] },
    });

    expect(result).toEqual({
      ok: true,
      value: { eventId: 22915, rosterEventId: 21880, include: [] },
    });
  });

  it("reads the entry ids to leave out", () => {
    const result = readLeaderboardConfig({
      leaderboard: { eventId: 22915, exclude: ["cc-1585013"] },
    });

    expect(result).toEqual({
      ok: true,
      value: { eventId: 22915, include: [], exclude: ["cc-1585013"] },
    });
  });

  it("explains a missing event id", () => {
    const result = readLeaderboardConfig({ leaderboard: {} });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join(" ")).toMatch(/leaderboard.*eventId/);
  });
});
