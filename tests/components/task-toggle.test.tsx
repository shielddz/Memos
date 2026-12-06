/**
 * Ticking checklist items quickly on a slow server. Regression: with seven fast taps only
 * some ticks stuck, because each tap rewrote the memo from content that didn't have the
 * previous ticks yet, and every server reply put the boxes back to its own older state.
 */
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import { ReactNode } from "react";
import { api, Memo } from "@/lib/api";
import { notify } from "@/lib/confirm";
import { isSavingTasks, useToggleTask } from "@/lib/memos";
import { MEMOS } from "@/lib/query";

jest.mock("@/lib/confirm", () => ({ notify: jest.fn() }));

notifyManager.setScheduler((callback) => callback());

const LIST = [MEMOS, "list", "creator == users/demo", "NORMAL", "pinned desc, create_time desc"];
const CHECKLIST = ["- [ ] one", "- [ ] two", "- [ ] three", "- [ ] four"].join("\n");

const memo = (content: string): Memo => ({
  name: "memos/1",
  creator: "users/demo",
  content,
  visibility: "PRIVATE",
  state: "NORMAL",
  createTime: "2026-12-06T08:00:00Z",
  updateTime: "2026-12-06T08:00:00Z",
});

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const shown = () => qc.getQueryData<{ pages: { memos: Memo[] }[] }>(LIST)!.pages[0].memos[0];
const ticks = (content: string) => content.split("\n").map((l) => l.includes("[x]"));

/** A fake server whose replies arrive only when the test says so. */
function slowServer() {
  const calls: { content: string; reply: () => Promise<void>; fail: (e: Error) => Promise<void> }[] = [];
  jest.spyOn(api, "updateMemo").mockImplementation(
    (m) =>
      new Promise<Memo>((resolve, reject) => {
        const content = m.content!;
        calls.push({
          content,
          reply: () => act(async () => resolve(memo(content))),
          fail: (e) => act(async () => reject(e)),
        });
      }),
  );
  return calls;
}

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  qc.setQueryData(LIST, { pages: [{ memos: [memo(CHECKLIST)] }], pageParams: [""] });
});
afterEach(() => {
  qc.clear();
  jest.restoreAllMocks();
});

async function tap(toggle: (m: Memo, i: number) => void, index: number) {
  // Like MemoItem, always pass the memo as it is currently shown.
  await act(async () => toggle(shown(), index));
}

describe("useToggleTask", () => {
  it("keeps every tick when the user taps faster than the server replies", async () => {
    const server = slowServer();
    const { result } = await renderHook(() => useToggleTask(), { wrapper });

    await tap(result.current, 0);
    await tap(result.current, 1);
    await tap(result.current, 2);

    // All three show at once, but only one save is in flight.
    expect(ticks(shown().content)).toEqual([true, true, true, false]);
    expect(server).toHaveLength(1);
    expect(ticks(server[0].content)).toEqual([true, false, false, false]);

    // The first reply is already out of date: it must not untick two and three.
    await server[0].reply();
    expect(ticks(shown().content)).toEqual([true, true, true, false]);

    // The taps made meanwhile go out together, built on top of the first one.
    expect(server).toHaveLength(2);
    expect(ticks(server[1].content)).toEqual([true, true, true, false]);

    await tap(result.current, 3);
    await server[1].reply();
    expect(server).toHaveLength(3);
    await server[2].reply();

    expect(ticks(shown().content)).toEqual([true, true, true, true]);
    expect(isSavingTasks("memos/1")).toBe(false);
    expect(qc.getQueryState(LIST)!.isInvalidated).toBe(true);
  });

  it("unticks when the same box is tapped twice before the save lands", async () => {
    const server = slowServer();
    const { result } = await renderHook(() => useToggleTask(), { wrapper });

    await tap(result.current, 1);
    await tap(result.current, 1);
    expect(ticks(shown().content)).toEqual([false, false, false, false]);

    await server[0].reply();
    await server[1].reply();
    expect(ticks(server[1].content)).toEqual([false, false, false, false]);
    expect(ticks(shown().content)).toEqual([false, false, false, false]);
  });

  it("says so and reloads the memo when a save fails", async () => {
    const server = slowServer();
    const { result } = await renderHook(() => useToggleTask(), { wrapper });

    await tap(result.current, 0);
    await server[0].fail(new Error("Network request failed"));

    expect(notify).toHaveBeenCalledWith("Couldn't save the checklist", "Network request failed");
    expect(isSavingTasks("memos/1")).toBe(false);
    expect(qc.getQueryState(LIST)!.isInvalidated).toBe(true);
  });
});
