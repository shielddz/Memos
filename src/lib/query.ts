import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, err) => !(err instanceof ApiError && (err.isAuth || err.status === 404)) && count < 2,
    },
  },
});

/** Every query that renders memos starts with this key, so one invalidate refreshes them all. */
export const MEMOS = "memos";
