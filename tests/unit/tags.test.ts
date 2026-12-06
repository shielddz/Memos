import { appendTag, tagsIn } from "@/lib/tags";

describe("tagsIn", () => {
  it("finds tags at the start of a line, after a space and after a bracket", () => {
    expect([...tagsIn("#home groceries #shopping (#family)")]).toEqual(["home", "shopping", "family"]);
  });

  it("lowercases tags and drops duplicates", () => {
    expect([...tagsIn("#Work and #work again")]).toEqual(["work"]);
  });

  it("keeps nested, hyphenated, underscored and non-Latin tags whole", () => {
    expect([...tagsIn("#work/project-x #to_read #café #日本")]).toEqual(["work/project-x", "to_read", "café", "日本"]);
  });

  it("ignores Markdown headings, mid-word hashes and URL fragments", () => {
    expect(tagsIn("# Heading\nissue#12 https://example.com/page#section").size).toBe(0);
  });
});

describe("appendTag", () => {
  it("starts an empty memo with the tag", () => {
    expect(appendTag("", "home")).toBe("#home ");
    expect(appendTag("  \n", "home")).toBe("#home ");
  });

  it("adds the tag on a new paragraph after text", () => {
    expect(appendTag("Buy milk", "home")).toBe("Buy milk\n\n#home ");
  });

  it("joins an existing last line of tags", () => {
    expect(appendTag("Buy milk\n\n#home", "shopping")).toBe("Buy milk\n\n#home #shopping ");
  });

  it("trims trailing whitespace before appending", () => {
    expect(appendTag("Buy milk\n\n#home   \n\n", "shopping")).toBe("Buy milk\n\n#home #shopping ");
  });

  it("does not treat a heading as a tag line", () => {
    expect(appendTag("# Groceries", "home")).toBe("# Groceries\n\n#home ");
  });

  it("produces content whose tags tagsIn can read back", () => {
    const out = appendTag(appendTag("Plan the trip", "travel"), "summer");
    expect([...tagsIn(out)]).toEqual(["travel", "summer"]);
  });
});
