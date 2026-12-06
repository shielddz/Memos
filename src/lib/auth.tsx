import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { api, ApiError, configureClient, normalizeBaseUrl, User } from "./api";
import { queryClient } from "./query";
import { storage } from "./storage";

const KEY_URL = "memos.baseUrl";
const KEY_TOKEN = "memos.token";
const KEY_TOKEN_NAME = "memos.tokenName";
const KEY_USER = "memos.user";

type AuthState =
  | { status: "loading" }
  | { status: "signedOut"; lastUrl: string }
  | { status: "signedIn"; baseUrl: string; user: User; tokenName: string | null };

type AuthContextValue = {
  state: AuthState;
  user: User | null;
  baseUrl: string;
  signIn: (baseUrl: string, username: string, password: string) => Promise<void>;
  signInWithToken: (baseUrl: string, token: string) => Promise<void>;
  signUp: (baseUrl: string, username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

/** The signed-in user; only call inside the signed-in part of the app. */
export function useMe() {
  const { user } = useAuth();
  if (!user) throw new Error("useMe while signed out");
  return user;
}

const deviceLabel = () => `Memos mobile (${Platform.OS === "android" ? "Android" : Platform.OS})`;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const clearLocal = useCallback(async (lastUrl: string) => {
    await Promise.all([storage.remove(KEY_TOKEN), storage.remove(KEY_TOKEN_NAME), storage.remove(KEY_USER)]);
    configureClient({ baseUrl: lastUrl, token: null });
    queryClient.clear();
    setState({ status: "signedOut", lastUrl });
  }, []);

  const adopt = useCallback(
    async (baseUrl: string, token: string, tokenName: string | null, user: User) => {
      const url = normalizeBaseUrl(baseUrl);
      await storage.set(KEY_URL, url);
      await storage.set(KEY_TOKEN, token);
      if (tokenName) await storage.set(KEY_TOKEN_NAME, tokenName);
      else await storage.remove(KEY_TOKEN_NAME);
      await storage.set(KEY_USER, JSON.stringify(user));
      configureClient({ baseUrl: url, token }, () => void clearLocal(url));
      setState({ status: "signedIn", baseUrl: url, user, tokenName });
    },
    [clearLocal],
  );

  // Restore a saved session on launch.
  useEffect(() => {
    (async () => {
      const [url, token, tokenName, cachedUser] = await Promise.all([
        storage.get(KEY_URL),
        storage.get(KEY_TOKEN),
        storage.get(KEY_TOKEN_NAME),
        storage.get(KEY_USER),
      ]);
      if (!url || !token) {
        setState({ status: "signedOut", lastUrl: url ?? "" });
        return;
      }
      configureClient({ baseUrl: url, token }, () => void clearLocal(url));
      try {
        const user = await api.currentUser();
        await storage.set(KEY_USER, JSON.stringify(user));
        setState({ status: "signedIn", baseUrl: url, user, tokenName });
      } catch (e) {
        if (e instanceof ApiError && e.isAuth) return clearLocal(url);
        // Server unreachable: keep the session so the app opens with what it can.
        if (cachedUser) setState({ status: "signedIn", baseUrl: url, user: JSON.parse(cachedUser), tokenName });
        else setState({ status: "signedOut", lastUrl: url });
      }
    })();
  }, [clearLocal]);

  const signIn = useCallback(
    async (baseUrl: string, username: string, password: string) => {
      const res = await api.signIn(baseUrl, username, password);
      // Access tokens are short-lived and refreshed through a browser cookie, so
      // the app trades this one for a personal access token it can keep.
      try {
        const pat = await api.createToken(res.user.name, deviceLabel(), 0, baseUrl, res.accessToken);
        await adopt(baseUrl, pat.token, pat.personalAccessToken.name, res.user);
      } catch {
        await adopt(baseUrl, res.accessToken, null, res.user);
      }
    },
    [adopt],
  );

  const signInWithToken = useCallback(
    async (baseUrl: string, token: string) => {
      configureClient({ baseUrl, token: token.trim() });
      try {
        const user = await api.currentUser();
        await adopt(baseUrl, token.trim(), null, user);
      } catch (e) {
        configureClient({ baseUrl, token: null });
        throw e instanceof ApiError && e.isAuth ? new ApiError("That access token was not accepted.", e.code, e.status) : e;
      }
    },
    [adopt],
  );

  const signUp = useCallback(
    async (baseUrl: string, username: string, password: string) => {
      await api.createUser(baseUrl, { username, password });
      await signIn(baseUrl, username, password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    if (state.status !== "signedIn") return;
    const { baseUrl, tokenName } = state;
    // Revoke the token this device created, then end the session.
    if (tokenName) await api.deleteToken(tokenName).catch(() => undefined);
    await clearLocal(baseUrl);
  }, [state, clearLocal]);

  const setUser = useCallback((user: User) => {
    setState((s) => (s.status === "signedIn" ? { ...s, user } : s));
    void storage.set(KEY_USER, JSON.stringify(user));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      user: state.status === "signedIn" ? state.user : null,
      baseUrl: state.status === "signedIn" ? state.baseUrl : state.status === "signedOut" ? state.lastUrl : "",
      signIn,
      signInWithToken,
      signUp,
      signOut,
      setUser,
    }),
    [state, signIn, signInWithToken, signUp, signOut, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
