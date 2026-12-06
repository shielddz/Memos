/**
 * Connects the app's own API client (src/lib/api.ts) to a real Memos server for the
 * tests in tests/api. Defaults match the Docker server and seed data in dev/:
 *
 *   npm run dev:server && npm run dev:seed && npm run test:api
 *
 * Point it elsewhere with MEMOS_URL, MEMOS_USER and MEMOS_PASSWORD. Use a throwaway
 * account: the tests create memos (tagged with a unique #apitest… tag) and delete them.
 */
import { api, configureClient, Memo } from "@/lib/api";

export const SERVER = {
  url: process.env.MEMOS_URL ?? "http://localhost:5230",
  username: process.env.MEMOS_USER ?? "demo",
  password: process.env.MEMOS_PASSWORD ?? "demo-pass-123",
};

/** Unique per run, so a failed run's leftovers never match the next run's filters. */
export const RUN_TAG = `apitest${Date.now().toString(36)}`;

const created: string[] = [];

/** Creates a memo and remembers it for cleanup. */
export async function createMemo(memo: Partial<Memo>): Promise<Memo> {
  const m = await api.createMemo({ visibility: "PRIVATE", ...memo });
  created.unshift(m.name); // newest first, so comments go before their parent
  return m;
}

export async function signIn() {
  try {
    await api.instanceProfile(SERVER.url);
  } catch {
    throw new Error(
      `No Memos server at ${SERVER.url}. Start it with "npm run dev:server" and "npm run dev:seed", or set MEMOS_URL.`,
    );
  }
  const { user, accessToken } = await api.signIn(SERVER.url, SERVER.username, SERVER.password);
  configureClient({ baseUrl: SERVER.url, token: accessToken });
  return user;
}

/** Deletes everything the tests created, then ends the session. */
export async function cleanUp() {
  for (const name of created.splice(0)) await api.deleteMemo(name).catch(() => {});
  await api.signOut().catch(() => {});
}

/** Names of this run's memos matching a CEL filter. */
export async function namesMatching(filter: string, state: "NORMAL" | "ARCHIVED" = "NORMAL") {
  const { memos = [] } = await api.listMemos({ filter: `"${RUN_TAG}" in tags && (${filter})`, state, pageSize: 100 });
  return memos.map((m) => m.name);
}
