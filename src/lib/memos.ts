import { InfiniteData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, Memo, User } from "./api";
import { useMe } from "./auth";
import { notify } from "./confirm";
import { celString } from "./format";
import { MEMOS } from "./query";
import { toggleTask } from "./tasks";

type Page = { memos?: Memo[]; nextPageToken?: string };

/** Replace or drop a memo everywhere it is cached, so lists update without a refetch. */
export function usePatchMemoCache() {
  const qc = useQueryClient();
  return (memo: Memo, opts: { remove?: boolean } = {}) => {
    qc.setQueriesData<unknown>({ queryKey: [MEMOS] }, (data: any) => {
      if (!data) return data;
      if (data.pages) {
        const inf = data as InfiniteData<Page>;
        return {
          ...inf,
          pages: inf.pages.map((p) => ({
            ...p,
            memos: opts.remove
              ? p.memos?.filter((m) => m.name !== memo.name)
              : p.memos?.map((m) => (m.name === memo.name ? memo : m)),
          })),
        };
      }
      if (Array.isArray(data)) {
        return opts.remove ? data.filter((m: Memo) => m.name !== memo.name) : data.map((m: Memo) => (m.name === memo.name ? memo : m));
      }
      if (data.name === memo.name) return opts.remove ? undefined : memo;
      return data;
    });
  };
}

export function useMemoMutations() {
  const qc = useQueryClient();
  const patch = usePatchMemoCache();
  const refresh = () => qc.invalidateQueries({ queryKey: [MEMOS] });
  const refreshStats = () => qc.invalidateQueries({ queryKey: ["stats"] });

  const update = useMutation({
    mutationFn: ({ memo, paths }: { memo: Partial<Memo> & { name: string }; paths: string[] }) =>
      api.updateMemo(memo, paths),
    onMutate: ({ memo }) => {
      // Optimistic for quick toggles (tasks, pin).
      const current = qc.getQueryData<Memo>([MEMOS, "detail", memo.name]);
      if (current) patch({ ...current, ...memo } as Memo);
    },
    onSuccess: (m, { paths }) => {
      patch(m);
      if (paths.some((p) => p === "state" || p === "pinned" || p === "visibility")) refresh();
      // A content change (a ticked task, a new tag) can move the memo in or out of a filtered
      // list such as "Open tasks". Mark every list stale so it reloads the next time it is shown,
      // but leave the one on screen alone so the memo doesn't vanish mid-tap.
      else void qc.invalidateQueries({ queryKey: [MEMOS], refetchType: "none" });
      refreshStats();
    },
    onError: () => refresh(),
  });

  const remove = useMutation({
    mutationFn: (memo: Memo) => api.deleteMemo(memo.name).then(() => memo),
    onSuccess: (m) => {
      patch(m, { remove: true });
      refresh();
      refreshStats();
    },
  });

  const react = useMutation({
    mutationFn: async ({ memo, emoji, me }: { memo: Memo; emoji: string; me: string }) => {
      const mine = memo.reactions?.find((r) => r.creator === me && r.reactionType === emoji);
      if (mine) await api.deleteReaction(mine.name);
      else await api.upsertReaction(memo.name, emoji);
      return api.getMemo(memo.name);
    },
    onSuccess: (m) => {
      patch(m);
      qc.setQueryData([MEMOS, "detail", m.name], m);
    },
  });

  return { update, remove, react, refresh };
}

/**
 * Checklist taps waiting to be saved, by memo name. `content` is the memo as the user last saw
 * it, with every tap applied; `saving` is true while a request for that memo is in flight.
 */
const pendingTasks = new Map<string, { content: string; saving: boolean }>();

/** True while ticks on this memo are still being saved (for tests). */
export const isSavingTasks = (name: string) => pendingTasks.has(name);

/**
 * Ticks a checklist item. Rapid taps must all stick, even on a slow server, so:
 * - each tap is applied to the newest local content (not the last copy the server sent back),
 *   and shown at once;
 * - only one save per memo is in flight; taps made meanwhile go out together in the next save;
 * - a server reply is only shown when no newer tap is waiting, so the boxes never flicker back.
 */
export function useToggleTask() {
  const qc = useQueryClient();
  const patch = usePatchMemoCache();

  const save = async (memo: Memo, pending: { content: string; saving: boolean }) => {
    pending.saving = true;
    try {
      for (;;) {
        const sent = pending.content;
        const saved = await api.updateMemo({ name: memo.name, content: sent }, ["content"]);
        if (pending.content === sent) {
          pendingTasks.delete(memo.name);
          patch(saved);
          break;
        }
      }
      // Same as any content edit: filtered lists such as "Open tasks" reload next time they show.
      void qc.invalidateQueries({ queryKey: [MEMOS], refetchType: "none" });
      void qc.invalidateQueries({ queryKey: ["stats"] });
    } catch (e) {
      pendingTasks.delete(memo.name);
      void qc.invalidateQueries({ queryKey: [MEMOS] });
      notify("Couldn't save the checklist", (e as Error).message);
    }
  };

  return (memo: Memo, index: number) => {
    const pending = pendingTasks.get(memo.name) ?? { content: memo.content, saving: false };
    pending.content = toggleTask(pending.content, index);
    pendingTasks.set(memo.name, pending);
    patch({ ...memo, content: pending.content });
    if (!pending.saving) void save(memo, pending);
  };
}

/** Users are looked up by resource name and cached for the session. */
export function useUser(name?: string) {
  return useQuery({
    queryKey: ["user", name],
    queryFn: () => api.getUser(name!),
    enabled: !!name,
    staleTime: 10 * 60_000,
  });
}

export const displayName = (u?: User | null, fallback = "") => u?.displayName || u?.username || fallback;

/** Stats for the signed-in user's own top-level memos (tag counts, activity). Shared cache. */
export function useMyStats() {
  const me = useMe();
  return useQuery({
    queryKey: ["stats", MEMOS, me.name],
    queryFn: () => api.userStats(me.name, `creator == ${celString(me.name)} && parent == null`),
  });
}
