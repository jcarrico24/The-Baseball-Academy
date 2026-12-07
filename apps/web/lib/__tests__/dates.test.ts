import { describe, expect, it } from "vitest";
import { dateForWeekday, isValidIsoDate } from "@/lib/dates";

describe("isValidIsoDate", () => {
  it("accepts real calendar dates, including a leap day", () => {
    expect(isValidIsoDate("2026-12-07")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true); // 2028 is a leap year
  });

  it("rejects a Feb 29 in a non-leap year", () => {
    expect(isValidIsoDate("2026-02-29")).toBe(false);
  });

  it("rejects an invalid day-of-month and malformed input", () => {
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("not-a-date")).toBe(false);
    expect(isValidIsoDate("2026-1-1")).toBe(false); // must be zero-padded
    expect(isValidIsoDate("")).toBe(false);
  });
});

describe("dateForWeekday", () => {
  it("maps every weekday of a known Monday-anchored week correctly", () => {
    expect(dateForWeekday("2026-12-07", "mon")).toBe("2026-12-07");
    expect(dateForWeekday("2026-12-07", "wed")).toBe("2026-12-09");
    expect(dateForWeekday("2026-12-07", "sun")).toBe("2026-12-13");
  });

  it("wraps forward even when the anchor itself isn't a Monday", () => {
    // 2026-12-09 is a Wednesday; "mon" should resolve to the Monday of
    // *that* week having already passed, so it wraps to next Monday.
    expect(dateForWeekday("2026-12-09", "mon")).toBe("2026-12-14");
    expect(dateForWeekday("2026-12-09", "wed")).toBe("2026-12-09");
  });

  it("crosses a leap day without drifting", () => {
    expect(dateForWeekday("2028-02-28", "tue")).toBe("2028-02-29");
    expect(dateForWeekday("2028-02-28", "wed")).toBe("2028-03-01");
  });
});
