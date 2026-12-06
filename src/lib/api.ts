/**
 * Memos API client.
 *
 * Memos 26.x serves its API over the Connect protocol: every RPC is
 * `POST {server}/memos.api.<Service>/<Method>` with the request message as JSON
 * (camelCase field names, FieldMask paths in camelCase too). This is the same
 * transport the official web client uses. Binary files come from `/file/...`.
 */

export type Visibility = "PRIVATE" | "PROTECTED" | "PUBLIC" | "SPACE";
export type State = "NORMAL" | "ARCHIVED";

export type User = {
  name: string;
  username: string;
  displayName?: string;
  email?: string;
  avatarUrl?: string;
  description?: string;
  role: "ADMIN" | "USER";
  state?: State;
  createTime?: string;
};

export type Attachment = {
  name: string;
  creator?: string;
  filename: string;
  type: string;
  externalLink?: string;
  memo?: string;
  size?: string;
  createTime?: string;
  mediaMetadata?: { width?: number; height?: number };
};

export type MemoRelation = {
  memo: { name: string; snippet?: string };
  relatedMemo: { name: string; snippet?: string };
  type: "REFERENCE";
};

export type Reaction = { name: string; creator: string; reactionType: string; createTime?: string };

export type Location = { placeholder?: string; latitude?: number; longitude?: number };

export type Memo = {
  name: string;
  creator: string;
  space?: string;
  content: string;
  location?: Location;
  visibility: Visibility;
  state: State;
  pinned?: boolean;
  attachments?: Attachment[];
  relations?: MemoRelation[];
  reactions?: Reaction[];
  parent?: string;
  tags?: string[];
  property?: {
    title?: string;
    hasLink?: boolean;
    hasCode?: boolean;
    hasTaskList?: boolean;
    hasIncompleteTasks?: boolean;
  };
  snippet?: string;
  createTime: string;
  updateTime: string;
  commentCount?: number;
};

export type MemoView = {
  name: string;
  title: string;
  filter: string;
  icon?: { emoji?: string; lucide?: string };
};

export type MemoShare = { name: string; createTime?: string; expireTime?: string };

export type UserStats = {
  name: string;
  totalMemoCount: number;
  memoTypeStats?: { linkCount?: number; codeCount?: number; todoCount?: number; undoCount?: number };
  tagCounts?: Record<string, number>;
  pinnedMemos?: string[];
  memoCreatedTimestamps?: string[];
  attachmentStorageBytes?: string;
};

export type Space = {
  name: string;
  title: string;
  description?: string;
  icon?: { emoji?: string; lucide?: string };
  currentUserRole?: "ADMIN" | "USER";
  memberCount?: number;
};

export type SpaceMember = { name: string; user: string; role: "ADMIN" | "USER" };

export type UserNotification = {
  name: string;
  sender?: string;
  senderUser?: User;
  type: "MEMO_COMMENT" | "MEMO_MENTION" | "SPACE_INVITATION";
  memoComment?: { memo: string; relatedMemo: string; memoSnippet?: string; relatedMemoSnippet?: string };
  memoMention?: { memo: string; relatedMemo?: string; memoSnippet?: string; relatedMemoSnippet?: string };
  spaceInvitation?: { spaceInvitation: string; space?: Space; state?: string };
  status: "UNREAD" | "ARCHIVED";
  createTime: string;
};

export type PersonalAccessToken = {
  name: string;
  description?: string;
  createTime?: string;
  expireTime?: string;
  lastUseTime?: string;
};

export type UserWebhook = { name: string; url: string; displayName?: string; createTime?: string };

export type GeneralSetting = {
  locale?: string;
  memoVisibility?: string;
  theme?: string;
  saveMediaMetadata?: boolean;
};

export type InstanceProfile = {
  version: string;
  demo?: boolean;
  instanceUrl?: string;
  accessMode?: string;
  needsSetup?: boolean;
  admin?: User;
};

export type GeneralInstanceSetting = {
  disallowUserRegistration?: boolean;
  disallowPasswordAuth?: boolean;
  additionalScript?: string;
  customProfile?: { title?: string; description?: string; logoUrl?: string };
  weekStartDayOffset?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
  }
  get isAuth() {
    return this.code === "unauthenticated" || this.status === 401;
  }
}

type Session = { baseUrl: string; token: string | null };
let session: Session = { baseUrl: "", token: null };
let onUnauthenticated: (() => void) | null = null;

export const configureClient = (next: Session, onAuthLost?: () => void) => {
  session = { baseUrl: normalizeBaseUrl(next.baseUrl), token: next.token };
  onUnauthenticated = onAuthLost ?? null;
};

export const getSession = () => session;

export const hasScheme = (input: string) => /^https?:\/\//i.test(input.trim());

export function normalizeBaseUrl(input: string) {
  let url = input.trim();
  if (!url) return "";
  // No scheme typed: assume https. The sign-in screen falls back to http for LAN servers.
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, "");
}

export const authHeaders = (): Record<string, string> =>
  session.token ? { Authorization: `Bearer ${session.token}` } : {};

/** Absolute URL for a stored attachment (needs auth headers unless public). */
export const attachmentUrl = (a: Attachment, opts: { thumbnail?: boolean } = {}) => {
  if (a.externalLink) return a.externalLink;
  const base = `${session.baseUrl}/file/${a.name}/${encodeURIComponent(a.filename)}`;
  return opts.thumbnail ? `${base}?thumbnail=true` : base;
};

export const avatarUrl = (user?: Pick<User, "avatarUrl"> | null) => {
  const url = user?.avatarUrl;
  if (!url) return undefined;
  if (/^(https?:|data:)/.test(url)) return url;
  return `${session.baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
};

async function rpc<T>(service: string, method: string, body: object = {}, base = session.baseUrl): Promise<T> {
  if (!base) throw new ApiError("No server configured", "failed_precondition", 0);
  let res: Response;
  try {
    res = await fetch(`${base}/memos.api.${service}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Connect-Protocol-Version": "1", ...authHeaders() },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Can't reach ${base}. Check the address and that your phone is on the same network.`, "unavailable", 0);
  }
  const text = await res.text();
  let json: any = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      throw new ApiError(`The server at ${base} didn't answer like a Memos server (HTTP ${res.status}).`, "unknown", res.status);
    }
  }
  if (!res.ok) {
    const err = new ApiError(json.message || `Request failed (HTTP ${res.status})`, String(json.code ?? "unknown"), res.status);
    if (err.isAuth && session.token) onUnauthenticated?.();
    throw err;
  }
  return json as T;
}

const mask = (...paths: string[]) => paths.join(",");

// ---------- Instance & auth ----------

export const api = {
  async instanceProfile(base?: string) {
    const url = normalizeBaseUrl(base ?? session.baseUrl);
    let res: Response;
    try {
      res = await fetch(`${url}/api/instance/profile`);
    } catch {
      throw new ApiError(`Can't reach ${url}. Check the address and that your phone is on the same network.`, "unavailable", 0);
    }
    if (!res.ok) throw new ApiError(`No Memos server found at ${url} (HTTP ${res.status}).`, "not_found", res.status);
    try {
      return (await res.json()) as InstanceProfile;
    } catch {
      throw new ApiError(`No Memos server found at ${url}.`, "not_found", res.status);
    }
  },

  async generalInstanceSetting(base?: string) {
    const r = await rpc<{ generalSetting?: GeneralInstanceSetting }>(
      "InstanceService",
      "GetInstanceSetting",
      { name: "instance/settings/GENERAL" },
      base ? normalizeBaseUrl(base) : undefined,
    ).catch(() => ({ generalSetting: {} as GeneralInstanceSetting }));
    return r.generalSetting ?? {};
  },

  signIn: (base: string, username: string, password: string) =>
    rpc<{ user: User; accessToken: string; accessTokenExpireTime: string }>(
      "AuthService",
      "SignIn",
      { passwordCredentials: { username, password } },
      normalizeBaseUrl(base),
    ),

  signOut: () => rpc("AuthService", "SignOut"),

  currentUser: () => rpc<{ user: User }>("AuthService", "GetCurrentUser").then((r) => r.user),

  createUser: (base: string, user: Partial<User> & { password: string }) =>
    rpc<User>("UserService", "CreateUser", { user, userId: user.username }, normalizeBaseUrl(base)),

  // ---------- Memos ----------

  listMemos: (p: { filter?: string; pageSize?: number; pageToken?: string; state?: State; orderBy?: string }) =>
    rpc<{ memos?: Memo[]; nextPageToken?: string }>("MemoService", "ListMemos", {
      pageSize: p.pageSize ?? 20,
      pageToken: p.pageToken ?? "",
      filter: p.filter ?? "",
      state: p.state ?? "NORMAL",
      orderBy: p.orderBy ?? "pinned desc, create_time desc",
    }),

  getMemo: (name: string) => rpc<Memo>("MemoService", "GetMemo", { name }),

  createMemo: (memo: Partial<Memo>) => rpc<Memo>("MemoService", "CreateMemo", { memo }),

  updateMemo: (memo: Partial<Memo> & { name: string }, paths: string[]) =>
    rpc<Memo>("MemoService", "UpdateMemo", { memo, updateMask: mask(...paths) }),

  deleteMemo: (name: string) => rpc("MemoService", "DeleteMemo", { name }),

  setMemoRelations: (name: string, relations: MemoRelation[]) =>
    rpc("MemoService", "SetMemoRelations", { name, relations }),

  listComments: (parent: string) =>
    rpc<{ memos?: Memo[] }>("MemoService", "ListMemos", {
      pageSize: 200,
      filter: `parent == "${parent}"`,
      orderBy: "create_time asc",
    }).then((r) => r.memos ?? []),

  upsertReaction: (parent: string, reactionType: string) =>
    rpc<Reaction>("MemoService", "UpsertMemoReaction", { parent, reaction: { reactionType } }),

  deleteReaction: (name: string) => rpc("MemoService", "DeleteMemoReaction", { name }),

  listShares: (parent: string) =>
    rpc<{ memoShares?: MemoShare[] }>("MemoService", "ListMemoShares", { parent }).then((r) => r.memoShares ?? []),

  createShare: (parent: string, expireTime?: string) =>
    rpc<MemoShare>("MemoService", "CreateMemoShare", { parent, memoShare: expireTime ? { expireTime } : {} }),

  deleteShare: (name: string) => rpc("MemoService", "DeleteMemoShare", { name }),

  // ---------- Attachments ----------

  listAttachments: (pageToken?: string) =>
    rpc<{ attachments?: Attachment[]; nextPageToken?: string }>("AttachmentService", "ListAttachments", {
      pageSize: 60,
      pageToken: pageToken ?? "",
    }),

  createAttachment: (a: { filename: string; type: string; content: string }) =>
    rpc<Attachment>("AttachmentService", "CreateAttachment", { attachment: a }),

  deleteAttachment: (name: string) => rpc("AttachmentService", "DeleteAttachment", { name }),

  // ---------- Users ----------

  getUser: (name: string) => rpc<User>("UserService", "GetUser", { name }),

  batchGetUsers: (names: string[]) =>
    rpc<{ users?: User[] }>("UserService", "BatchGetUsers", { names }).then((r) => r.users ?? []),

  listUsers: () => rpc<{ users?: User[] }>("UserService", "ListUsers", { pageSize: 200 }).then((r) => r.users ?? []),

  updateUser: (user: Partial<User> & { name: string; password?: string }, paths: string[]) =>
    rpc<User>("UserService", "UpdateUser", { user, updateMask: mask(...paths) }),

  adminCreateUser: (user: Partial<User> & { username: string; password: string }) =>
    rpc<User>("UserService", "CreateUser", { user, userId: user.username }),

  deleteUser: (name: string) => rpc("UserService", "DeleteUser", { name }),

  userStats: (name: string, filter?: string) =>
    rpc<UserStats>("UserService", "GetUserStats", { name, filter: filter ?? "" }),

  generalSetting: (user: string) =>
    rpc<{ generalSetting?: GeneralSetting }>("UserService", "GetUserSetting", { name: `${user}/settings/GENERAL` })
      .then((r) => r.generalSetting ?? {})
      .catch(() => ({}) as GeneralSetting),

  updateGeneralSetting: (user: string, value: GeneralSetting, paths: (keyof GeneralSetting)[]) =>
    rpc("UserService", "UpdateUserSetting", {
      userSetting: { name: `${user}/settings/GENERAL`, generalSetting: value },
      updateMask: mask(...paths),
    }),

  // ---------- Memo views (shortcuts) ----------

  listViews: (user: string) =>
    rpc<{ memoViews?: MemoView[] }>("UserService", "ListMemoViews", { parent: user }).then((r) => r.memoViews ?? []),

  createView: (user: string, view: Omit<MemoView, "name">) =>
    rpc<MemoView>("UserService", "CreateMemoView", { parent: user, memoView: view }),

  updateView: (view: MemoView) =>
    rpc<MemoView>("UserService", "UpdateMemoView", { memoView: view, updateMask: mask("title", "filter", "icon") }),

  deleteView: (name: string) => rpc("UserService", "DeleteMemoView", { name }),

  // ---------- Inbox ----------

  listNotifications: (user: string) =>
    rpc<{ notifications?: UserNotification[] }>("UserService", "ListUserNotifications", {
      parent: user,
      pageSize: 100,
    }).then((r) => r.notifications ?? []),

  updateNotification: (name: string, status: UserNotification["status"]) =>
    rpc("UserService", "UpdateUserNotification", { notification: { name, status }, updateMask: "status" }),

  deleteNotification: (name: string) => rpc("UserService", "DeleteUserNotification", { name }),

  // ---------- Spaces ----------

  listSpaces: () => rpc<{ spaces?: Space[] }>("SpaceService", "ListSpaces", { pageSize: 100 }).then((r) => r.spaces ?? []),

  getSpace: (name: string) => rpc<Space>("SpaceService", "GetSpace", { name }),

  createSpace: (space: Omit<Space, "name">) => rpc<Space>("SpaceService", "CreateSpace", { space }),

  deleteSpace: (name: string) => rpc("SpaceService", "DeleteSpace", { name }),

  listSpaceMembers: (parent: string) =>
    rpc<{ spaceMembers?: SpaceMember[] }>("SpaceService", "ListSpaceMembers", { parent }).then(
      (r) => r.spaceMembers ?? [],
    ),

  inviteToSpace: (parent: string, invitee: string) =>
    rpc("SpaceService", "CreateSpaceInvitation", { parent, spaceInvitation: { invitee, role: "USER" } }),

  acceptInvitation: (name: string) => rpc("SpaceService", "AcceptSpaceInvitation", { name }),

  declineInvitation: (name: string) => rpc("SpaceService", "DeclineSpaceInvitation", { name }),

  leaveSpace: (memberName: string) => rpc("SpaceService", "DeleteSpaceMember", { name: memberName }),

  // ---------- Access tokens & webhooks ----------

  listTokens: (user: string) =>
    rpc<{ personalAccessTokens?: PersonalAccessToken[] }>("UserService", "ListPersonalAccessTokens", {
      parent: user,
    }).then((r) => r.personalAccessTokens ?? []),

  createToken: (user: string, description: string, expiresInDays = 0, base?: string, bearer?: string) => {
    // Used during sign-in, before the session is configured.
    if (base && bearer) {
      const prev = session;
      session = { baseUrl: normalizeBaseUrl(base), token: bearer };
      return rpc<{ personalAccessToken: PersonalAccessToken; token: string }>(
        "UserService",
        "CreatePersonalAccessToken",
        { parent: user, description, expiresInDays },
      ).finally(() => {
        session = prev;
      });
    }
    return rpc<{ personalAccessToken: PersonalAccessToken; token: string }>(
      "UserService",
      "CreatePersonalAccessToken",
      { parent: user, description, expiresInDays },
    );
  },

  deleteToken: (name: string) => rpc("UserService", "DeletePersonalAccessToken", { name }),

  listWebhooks: (user: string) =>
    rpc<{ webhooks?: UserWebhook[] }>("UserService", "ListUserWebhooks", { parent: user }).then((r) => r.webhooks ?? []),

  createWebhook: (user: string, url: string, displayName: string) =>
    rpc<UserWebhook>("UserService", "CreateUserWebhook", { parent: user, webhook: { url, displayName } }),

  deleteWebhook: (name: string) => rpc("UserService", "DeleteUserWebhook", { name }),
};

/** Resolves the PAT name for the token currently in use, if it is one we created. */
export const memoId = (name: string) => name.split("/").pop() ?? name;
