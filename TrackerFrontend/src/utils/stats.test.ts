import { describe, expect, it } from "vitest";
import type { DayEntry, PublicHoliday } from "../types";
import { computeCycleStats, computeLeaveSummary } from "./stats";
import { formatDate } from "./dateUtils";

const entries = (list: [string, DayEntry["status"]][]) =>
  Object.fromEntries(list.map(([date, status]) => [date, { date, status }]));

const Q3_26 = {
  id: "2026-07-01",
  label: "Q3-26",
  startDate: "2026-07-01",
  endDate: "2026-09-30",
};

const holiday = (date: string): PublicHoliday => ({
  id: date,
  date,
  name: "H",
  regions: ["south"],
});

describe("computeCycleStats — cycle mode", () => {
  const cycle = {
    id: "2026-11-09",
    label: "",
    startDate: "2026-11-09",
    endDate: "2026-12-06",
  };

  it("target = ceil(50% × (working days − leaves))", () => {
    const s = computeCycleStats(
      cycle,
      entries([
        ["2026-11-11", "annual"],
        ["2026-11-12", "sick"],
        ["2026-11-16", "wfo"],
        ["2026-11-17", "wfh"],
      ]),
      [holiday("2026-11-10")],
      false,
    );
    expect(s.workingDays).toBe(19); // 20 weekdays − 1 holiday
    expect(s.totalLeaves).toBe(2);
    expect(s.effectiveWorkDays).toBe(17);
    expect(s.targetDays).toBe(9);
    expect(s.wfoDays).toBe(1);
    expect(s.wfhDays).toBe(1);
  });

  it("half-day leave + other half WFO / WFH counts 0.5 each", () => {
    const s = computeCycleStats(
      cycle,
      {
        "2026-11-11": { date: "2026-11-11", status: "annual", half: "first", otherHalf: "wfo" },
        "2026-11-12": { date: "2026-11-12", status: "sick", half: "second", otherHalf: "wfh" },
      },
      [],
      false,
    );
    expect(s.totalLeaves).toBe(1);
    expect(s.wfoDays).toBe(0.5);
    expect(s.wfhDays).toBe(0.5);
    expect(s.attendedDays).toBe(0.5);
  });
});

describe("computeCycleStats — quarter mode", () => {
  it("expected = ceil(50% of ALL weekdays); holidays and leaves don't reduce it", () => {
    const s = computeCycleStats(
      Q3_26,
      entries([["2026-07-01", "annual"]]),
      [holiday("2026-09-14")],
      true,
    );
    expect(s.effectiveWorkDays).toBe(66);
    expect(s.workingDays).toBe(65);
    expect(s.targetDays).toBe(33);
  });

  it("uses the manual override when set", () => {
    expect(computeCycleStats(Q3_26, {}, [], true, 30).targetDays).toBe(30);
  });
});

describe("computeLeaveSummary", () => {
  it("splits taken vs applied around today", () => {
    const r = computeLeaveSummary(
      entries([
        ["2026-03-02", "annual"],
        ["2026-12-01", "annual"],
        ["2026-04-01", "sick"],
      ]),
      {},
      "2026-11-26",
    );
    const y = r.years["2026"];
    expect(r.currentYear).toBe("2026");
    expect(y.annualTaken).toBe(1);
    expect(y.annualApplied).toBe(1);
    expect(y.sickRemaining).toBe(5);
  });

  it("carries forward at most 12 unused days per year", () => {
    const r = computeLeaveSummary({}, {}, "2026-06-01");
    expect(r.years["2026"].carryForwardToNextYear).toBe(12);
  });

  it("caps the running balance at 45 and honours a manual seed", () => {
    const r = computeLeaveSummary({}, { "2026": 40 }, "2026-06-01");
    expect(r.years["2026"].broughtForward).toBe(40);
    expect(r.years["2026"].isSeeded).toBe(true);
    expect(r.years["2026"].carryForwardToNextYear).toBe(45);
  });

  it("uses carried days once fresh leave is exhausted", () => {
    const days = Array.from({ length: 30 }, (_, i) =>
      [formatDate(new Date(2026, 0, 5 + i)), "annual"] as [string, "annual"],
    );
    const r = computeLeaveSummary(entries(days), { "2026": 10 }, "2026-12-31");
    expect(r.years["2026"].annualRemaining).toBe(4); // 24 + 10 − 30
    expect(r.years["2026"].carryForwardToNextYear).toBe(4);
  });

  it("automatically carries this year's remaining leave into next year", () => {
    const days = Array.from({ length: 20 }, (_, i) =>
      [formatDate(new Date(2026, 0, 5 + i)), "annual"] as [string, "annual"],
    );
    const r = computeLeaveSummary(entries(days), { "2026": 3 }, "2026-12-24");
    // 2026: 4 fresh days unused + 3 carried in → 7 roll into 2027
    expect(r.years["2026"].remainingBroughtForward).toBe(3);
    expect(r.years["2026"].carryForwardToNextYear).toBe(7);
    expect(r.years["2027"].broughtForward).toBe(7);
    expect(r.years["2027"].autoBroughtForward).toBe(7);
    expect(r.years["2027"].isSeeded).toBe(false);
    expect(r.years["2027"].totalAvailable).toBe(31);
  });

  it("overriding next year's carry-in leaves this year untouched", () => {
    const base = computeLeaveSummary({}, { "2026": 5 }, "2026-12-24");
    const edited = computeLeaveSummary({}, { "2026": 5, "2027": 2 }, "2026-12-24");
    expect(edited.years["2026"]).toEqual(base.years["2026"]);
    expect(edited.years["2027"].broughtForward).toBe(2);
    expect(edited.years["2027"].autoBroughtForward).toBe(17); // 12 new + 5 carried
    expect(edited.years["2027"].isSeeded).toBe(true);
  });

  it("carries an accumulated balance over in full, minus what was used beyond the new days", () => {
    // 18.5 carried in, 24.5 used: 24 new days used up, 0.5 taken from the carried balance
    const days = Array.from({ length: 25 }, (_, i) =>
      [formatDate(new Date(2026, 0, 5 + i)), "annual"] as [string, "annual"],
    );
    const e: Record<string, DayEntry> = entries(days);
    e[days[24][0]] = { date: days[24][0], status: "annual", half: "first" };
    const y = computeLeaveSummary(e, { "2026": 18.5 }, "2026-12-24").years;
    expect(y["2026"].annualUsed).toBe(24.5);
    expect(y["2026"].annualRemaining).toBe(18);
    expect(y["2026"].remainingBroughtForward).toBe(18);
    expect(y["2026"].carryForwardEligibleThisYear).toBe(0);
    expect(y["2027"].broughtForward).toBe(18);
  });

  it("computes years up to untilYear so far-future cycles have figures", () => {
    const r = computeLeaveSummary({}, {}, "2026-12-24", "2028");
    expect(r.years["2028"].broughtForward).toBe(24); // 12 + 12, under the 45 cap
  });

  it("keeps last year's figures after the New Year rollover", () => {
    const e = entries([["2026-03-02", "annual"]]);
    const before = computeLeaveSummary(e, {}, "2026-12-31");
    const after = computeLeaveSummary(e, {}, "2027-01-01");
    expect(after.currentYear).toBe("2027");
    expect(after.years["2026"].annualUsed).toBe(before.years["2026"].annualUsed);
    expect(after.years["2026"].carryForwardToNextYear).toBe(12);
    expect(after.years["2027"].broughtForward).toBe(12);
    expect(after.years["2028"]).toBeDefined(); // next year is always projected
  });
});
