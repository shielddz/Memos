/**
 * The memo cache: edits must show up in every loaded list, and lists whose filter a memo
 * may have left (or joined) must reload. Regression: ticking the last open task kept the
 * memo in "Open tasks" until the app restarted.
 */
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import { ReactNode } from "react";
import { api, Memo } from "@/lib/api";
import { useMemoMutations } from "@/lib/memos";
import { MEMOS } from "@/lib/query";

const memo = (id: string, content: string, extra: Partial<Memo> = {}): Memo => ({
  name: `memos/${id}`,
  creator: "users/demo",
  content,
  visibility: "PRIVATE",
  state: "NORMAL",
  createTime: "2026-12-06T08:00:00Z",
  updateTime: "2026-12-06T08:00:00Z",
  ...extra,
});

const ALL = [MEMOS, "list", "creator == users/demo", "NORMAL", "pinned desc, create_time desc"];
const OPEN_TASKS = [MEMOS, "list", "creator == users/demo && has_incomplete_tasks == true", "NORMAL", "pinned desc, create_time desc"];
const DETAIL = [MEMOS, "detail", "memos/1"];

// React Query normally tells components about a finished mutation on a setTimeout(0), which can
// land after act() has closed and log "not wrapped in act". Deliver it synchronously instead.
notifyManager.setScheduler((callback) => callback());

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const pages = (...memos: Memo[]) => ({ pages: [{ memos }], pageParams: [""] });
const listNames = (key: unknown[]) => qc.getQueryData<ReturnType<typeof pages>>(key)!.pages[0].memos.map((m) => m.content);

beforeEach(() => {
  // gcTime: Infinity schedules no cleanup timers, so Jest can exit when the tests end.
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  qc.setQueryData(ALL, pages(memo("1", "- [ ] Lemons"), memo("2", "Note")));
  qc.setQueryData(OPEN_TASKS, pages(memo("1", "- [ ] Lemons")));
  qc.setQueryData(DETAIL, memo("1", "- [ ] Lemons"));
});
afterEach(() => {
  qc.clear();
  jest.restoreAllMocks();
});

async function update(changed: Memo, paths: string[]) {
  jest.spyOn(api, "updateMemo").mockResolvedValue(changed);
  const { result } = await renderHook(() => useMemoMutations(), { wrapper });
  await act(() => result.current.update.mutateAsync({ memo: changed, paths }));
}

describe("useMemoMutations", () => {
  it("shows an edited memo in every loaded list and in its detail view", async () => {
    await update(memo("1", "- [x] Lemons"), ["content"]);
    expect(listNames(ALL)).toEqual(["- [x] Lemons", "Note"]);
    expect(listNames(OPEN_TASKS)).toEqual(["- [x] Lemons"]);
    expect(qc.getQueryData<Memo>(DETAIL)!.content).toBe("- [x] Lemons");
  });

  it("marks filtered lists stale after a content edit so they reload next time", async () => {
    await update(memo("1", "- [x] Lemons"), ["content"]);
    expect(qc.getQueryState(OPEN_TASKS)!.isInvalidated).toBe(true);
    expect(qc.getQueryState(ALL)!.isInvalidated).toBe(true);
  });

  it("refreshes lists when pinning changes the order", async () => {
    await update(memo("2", "Note", { pinned: true }), ["pinned"]);
    expect(qc.getQueryState(ALL)!.isInvalidated).toBe(true);
  });

  it("removes a deleted memo from every list", async () => {
    jest.spyOn(api, "deleteMemo").mockResolvedValue({});
    const { result } = await renderHook(() => useMemoMutations(), { wrapper });
    await act(() => result.current.remove.mutateAsync(memo("1", "- [ ] Lemons")));
    expect(listNames(ALL)).toEqual(["Note"]);
    expect(listNames(OPEN_TASKS)).toEqual([]);
  });
});
