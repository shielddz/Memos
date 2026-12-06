/**
 * Android only installs an update whose versionCode is higher than the installed one, and
 * releases only bump "version", so the code derived from it must always go up with it.
 */
import appJson from "../../app.json";
import config, { versionCodeFor } from "../../app.config";

describe("versionCodeFor", () => {
  it("packs major, minor and patch into one number", () => {
    expect(versionCodeFor("1.0.0")).toBe(10000);
    expect(versionCodeFor("1.2.3")).toBe(10203);
    expect(versionCodeFor("12.34.56")).toBe(123456);
  });

  it("goes up whenever the version does", () => {
    const versions = ["1.0.0", "1.0.1", "1.0.99", "1.1.0", "1.9.9", "1.10.0", "1.99.99", "2.0.0", "10.0.0"];
    const codes = versions.map(versionCodeFor);
    expect(codes).toEqual([...codes].sort((a, b) => a - b));
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("rejects versions that don't fit", () => {
    expect(() => versionCodeFor("1.0")).toThrow(/must look like 1.2.3/);
    expect(() => versionCodeFor("1.0.0-beta")).toThrow(/must look like 1.2.3/);
    expect(() => versionCodeFor("1.100.0")).toThrow(/99 or less/);
    expect(() => versionCodeFor("1.0.100")).toThrow(/99 or less/);
  });
});

describe("app config", () => {
  it("sets the Android versionCode from app.json's version", () => {
    const resolved = config({ config: appJson.expo } as never);
    expect(resolved.android?.versionCode).toBe(versionCodeFor(appJson.expo.version));
    expect(resolved.android?.package).toBe(appJson.expo.android.package);
  });
});
