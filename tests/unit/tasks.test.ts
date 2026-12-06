import { taskProgress, toggleTask } from "@/lib/tasks";

const LIST = ["# Groceries", "- [ ] Lemons", "- [x] Oat milk", "* [ ] Eggs", "1. [X] Bread"].join("\n");

describe("toggleTask", () => {
  it("checks an open task by its index", () => {
    expect(toggleTask(LIST, 0).split("\n")[1]).toBe("- [x] Lemons");
  });

  it("unchecks a done task, lower or upper case", () => {
    expect(toggleTask(LIST, 1).split("\n")[2]).toBe("- [ ] Oat milk");
    expect(toggleTask(LIST, 3).split("\n")[4]).toBe("1. [ ] Bread");
  });

  it("supports *, + and numbered list markers", () => {
    expect(toggleTask(LIST, 2).split("\n")[3]).toBe("* [x] Eggs");
    expect(toggleTask("+ [ ] Plus", 0)).toBe("+ [x] Plus");
    expect(toggleTask("2) [ ] Paren", 0)).toBe("2) [x] Paren");
  });

  it("changes only the targeted line", () => {
    const out = toggleTask(LIST, 2).split("\n");
    const before = LIST.split("\n");
    out.forEach((line, i) => i !== 3 && expect(line).toBe(before[i]));
  });

  it("handles indented sub-tasks", () => {
    expect(toggleTask("- [ ] Trip\n  - [ ] Passport", 1)).toBe("- [ ] Trip\n  - [x] Passport");
  });

  it("skips task-like lines inside fenced code", () => {
    const md = "```md\n- [ ] not a task\n```\n- [ ] real task";
    expect(toggleTask(md, 0)).toBe("```md\n- [ ] not a task\n```\n- [x] real task");
  });

  it("returns the content unchanged for an index that doesn't exist", () => {
    expect(toggleTask(LIST, 10)).toBe(LIST);
  });

  it("is undone by toggling the same task again", () => {
    expect(toggleTask(toggleTask(LIST, 0), 0)).toBe(LIST);
  });
});

describe("taskProgress", () => {
  it("counts done and total tasks", () => {
    expect(taskProgress(LIST)).toEqual({ done: 2, total: 4 });
  });

  it("ignores fenced code and plain list items", () => {
    expect(taskProgress("- plain\n```\n- [x] code\n```\n- [ ] task")).toEqual({ done: 0, total: 1 });
  });
});
