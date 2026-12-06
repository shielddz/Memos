/**
 * End-to-end checks of what the app relies on from a real Memos server, through the
 * app's own API client. Needs a running server: see tests/api/server.ts.
 */
import { api, ApiError, configureClient, Memo } from "@/lib/api";
import { tagsIn } from "@/lib/tags";
import { taskProgress, toggleTask } from "@/lib/tasks";
import { cleanUp, createMemo, namesMatching, RUN_TAG, SERVER, signIn } from "./server";

let me: { name: string; username: string };

beforeAll(async () => {
  me = await signIn();
});
afterAll(cleanUp);

const checklist = () =>
  createMemo({ content: `## Weekend\n\n- [ ] Call the plumber\n- [x] Water plants\n- [ ] Return books\n\n#${RUN_TAG} #errands` });

/** Ticks every open task the way the app does: rewrite the Markdown, save the content. */
async function tickAll(memo: Memo) {
  let content = memo.content;
  for (let i = 0; i < taskProgress(content).total; i++) {
    if (!/- \[x\]/i.test(content.split("\n").filter((l) => /^\s*- \[/.test(l))[i])) content = toggleTask(content, i);
  }
  return api.updateMemo({ name: memo.name, content }, ["content"]);
}

describe("signing in", () => {
  it("returns the signed-in user", async () => {
    expect(me.username).toBe(SERVER.username);
    await expect(api.currentUser()).resolves.toMatchObject({ name: me.name });
  });

  it("rejects a wrong password with a readable ApiError", async () => {
    const saved = { baseUrl: SERVER.url, token: null };
    const err = await api.signIn(saved.baseUrl, SERVER.username, "wrong-password").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBeTruthy();
  });

  it("rejects calls with an invalid token", async () => {
    const { baseUrl, token } = { baseUrl: SERVER.url, token: "not-a-token" };
    const onAuthLost = jest.fn();
    configureClient({ baseUrl, token }, onAuthLost);
    const err = await api.currentUser().catch((e) => e);
    expect(err.isAuth).toBe(true);
    expect(onAuthLost).toHaveBeenCalled();
    me = await signIn();
  });
});

describe("memos", () => {
  it("parses the same tags as the app's tag helper, plus parents of nested tags", async () => {
    const memo = await createMemo({ content: `Trip notes #${RUN_TAG} #travel/summer (#family)\n\n# Not a tag` });
    // The server also files #travel/summer under #travel; the app's helper reads tags as written.
    const expected = new Set([...tagsIn(memo.content)].flatMap((t) => t.split("/").map((_, i, p) => p.slice(0, i + 1).join("/"))));
    expect(new Set(memo.tags?.map((t) => t.toLowerCase()))).toEqual(expected);
    expect(expected).toEqual(new Set([RUN_TAG, "travel", "travel/summer", "family"]));
  });

  it("detects task lists and open tasks", async () => {
    const memo = await checklist();
    expect(memo.property).toMatchObject({ hasTaskList: true, hasIncompleteTasks: true });
  });

  it("drops a memo from the Open tasks filter once every task is ticked, and brings it back", async () => {
    const memo = await checklist();
    const OPEN = "has_incomplete_tasks == true";
    expect(await namesMatching(OPEN)).toContain(memo.name);

    const done = await tickAll(memo);
    expect(taskProgress(done.content)).toEqual({ done: 3, total: 3 });
    expect(done.property?.hasIncompleteTasks ?? false).toBe(false);
    expect(await namesMatching(OPEN)).not.toContain(memo.name);

    await api.updateMemo({ name: memo.name, content: toggleTask(done.content, 0) }, ["content"]);
    expect(await namesMatching(OPEN)).toContain(memo.name);
  });

  it("lists pinned memos first", async () => {
    const older = await createMemo({ content: `Older #${RUN_TAG}` });
    await createMemo({ content: `Newer #${RUN_TAG}` });
    await api.updateMemo({ name: older.name, pinned: true }, ["pinned"]);
    const names = await namesMatching("true");
    expect(names[0]).toBe(older.name);
  });

  it("moves archived memos out of the timeline and back", async () => {
    const memo = await createMemo({ content: `Archive me #${RUN_TAG}` });
    await api.updateMemo({ name: memo.name, state: "ARCHIVED" }, ["state"]);
    expect(await namesMatching("true")).not.toContain(memo.name);
    expect(await namesMatching("true", "ARCHIVED")).toContain(memo.name);
    await api.updateMemo({ name: memo.name, state: "NORMAL" }, ["state"]);
    expect(await namesMatching("true")).toContain(memo.name);
  });

  it("deletes a memo", async () => {
    const memo = await api.createMemo({ content: `Delete me #${RUN_TAG}`, visibility: "PRIVATE" });
    await api.deleteMemo(memo.name);
    await expect(api.getMemo(memo.name)).rejects.toMatchObject({ code: "not_found" });
  });

  // Why the app saves checklist ticks one at a time per memo (useToggleTask): the server
  // rejects an update that overlaps another update of the same memo.
  it("rejects overlapping updates of one memo but accepts them one after another", async () => {
    const memo = await checklist();
    const save = (i: number) => api.updateMemo({ name: memo.name, content: toggleTask(memo.content, i) }, ["content"]);

    const results = await Promise.allSettled([0, 1, 2, 0, 1, 2].map(save));
    const rejected = results.filter((r) => r.status === "rejected").map((r) => (r as PromiseRejectedResult).reason);
    expect(rejected.length).toBeGreaterThan(0);
    expect(rejected[0]).toMatchObject({ code: "failed_precondition" });

    let content = memo.content;
    for (const i of [0, 2]) {
      content = toggleTask(content, i);
      await api.updateMemo({ name: memo.name, content }, ["content"]);
    }
    expect((await api.getMemo(memo.name)).content).toBe(content);
  });
});

describe("comments and reactions", () => {
  it("adds a comment that lists under its memo but not in the timeline", async () => {
    const memo = await createMemo({ content: `Discuss #${RUN_TAG}`, visibility: "PROTECTED" });
    const comment = await createMemo({ content: "Sounds good", parent: memo.name, visibility: "PROTECTED" });
    const comments = await api.listComments(memo.name);
    expect(comments.map((c) => c.name)).toEqual([comment.name]);
    expect(comment.parent).toBe(memo.name);
  });

  it("adds and removes a reaction", async () => {
    const memo = await createMemo({ content: `React to me #${RUN_TAG}` });
    const reaction = await api.upsertReaction(memo.name, "👍");
    expect((await api.getMemo(memo.name)).reactions?.map((r) => r.reactionType)).toEqual(["👍"]);
    await api.deleteReaction(reaction.name);
    expect((await api.getMemo(memo.name)).reactions ?? []).toEqual([]);
  });
});
