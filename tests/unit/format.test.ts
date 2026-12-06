import { celString, dayKey, dayLabel, formatBytes, relativeTime } from "@/lib/format";

describe("celString", () => {
  it("quotes values for Memos CEL filters", () => {
    expect(celString("users/demo")).toBe('"users/demo"');
  });

  it("escapes quotes and backslashes so a value can't break out of the filter", () => {
    expect(celString('a"b\\c')).toBe('"a\\"b\\\\c"');
  });
});

describe("formatBytes", () => {
  it.each([
    [undefined, "0 B"],
    [512, "512 B"],
    ["2048", "2 KB"],
    [5 * 1024 * 1024, "5.0 MB"],
    [3 * 1024 ** 3, "3.00 GB"],
  ])("formats %p as %s", (input, out) => {
    expect(formatBytes(input)).toBe(out);
  });
});

describe("dates", () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 6, 15, 0, 0)); // 6 Dec 2026, 15:00 local
  });
  afterAll(() => jest.useRealTimers());

  it("groups by local calendar day", () => {
    expect(dayKey(new Date(2026, 11, 6, 0, 5).toISOString())).toBe("2026-12-06");
    expect(dayKey(new Date(2026, 0, 9, 23, 55).toISOString())).toBe("2026-01-09");
  });

  it("labels today and yesterday by name", () => {
    expect(dayLabel(new Date(2026, 11, 6, 8).toISOString())).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 5, 22).toISOString())).toBe("Yesterday");
  });

  it("adds the year only for other years", () => {
    expect(dayLabel(new Date(2026, 10, 2).toISOString())).not.toMatch(/2026/);
    expect(dayLabel(new Date(2025, 10, 2).toISOString())).toMatch(/2025/);
  });

  it.each([
    [10, "just now"],
    [5 * 60, "5 min ago"],
    [3 * 3600, "3 h ago"],
    [2 * 86400, "2 d ago"],
  ])("describes %p seconds ago as %s", (secs, out) => {
    expect(relativeTime(new Date(Date.now() - secs * 1000).toISOString())).toBe(out);
  });
});
