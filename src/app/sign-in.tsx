import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Eye, EyeOff, Server } from "lucide-react-native";
import { Button, ErrorNote, Field, IconButton, T } from "@/components/ui";
import { api, ApiError, GeneralInstanceSetting, hasScheme, InstanceProfile, normalizeBaseUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fonts, space, type, useTheme } from "@/lib/theme";

type Mode = "signIn" | "signUp" | "token";

export default function SignIn() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const [url, setUrl] = useState(auth.baseUrl || "");
  const [server, setServer] = useState<{ url: string; profile: InstanceProfile; general: GeneralInstanceSetting } | null>(null);
  const [mode, setMode] = useState<Mode>("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const connect = async () => {
    setError(null);
    setBusy(true);
    try {
      let base = normalizeBaseUrl(url);
      let profile: InstanceProfile;
      try {
        profile = await api.instanceProfile(base);
      } catch (e) {
        // Only when no scheme was typed and https can't connect at all: retry over http,
        // which is how most home-network servers (192.168.x.x:5230) are reached.
        if (hasScheme(url) || !(e instanceof ApiError) || e.code !== "unavailable") throw e;
        base = base.replace(/^https:/, "http:");
        try {
          profile = await api.instanceProfile(base);
        } catch {
          throw new ApiError(
            `Can't reach ${url.trim()} over https or http. Check the address and that your phone is on the same network.`,
            "unavailable",
            0,
          );
        }
      }
      const general = await api.generalInstanceSetting(base);
      setServer({ url: base, profile, general });
      setUrl(base);
      setMode(profile.needsSetup ? "signUp" : "signIn");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!server) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === "token") await auth.signInWithToken(server.url, token);
      else if (mode === "signUp") await auth.signUp(server.url, username.trim(), password);
      else await auth.signIn(server.url, username.trim(), password);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  const setup = server?.profile.needsSetup;
  const canSignUp = !!server && !setup && !server.general.disallowUserRegistration && !server.general.disallowPasswordAuth;
  const title = !server ? "Connect to your Memos" : setup ? "Set up this server" : mode === "signUp" ? "Create your account" : "Sign in";
  const action = mode === "token" ? "Sign in with token" : setup ? "Create admin account" : mode === "signUp" ? "Create account" : "Sign in";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.paper }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + space.xxl * 2,
          paddingBottom: insets.bottom + space.xl,
          paddingHorizontal: space.xl,
          gap: space.xl,
          maxWidth: 520,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <View style={{ gap: space.sm }}>
          <Wordmark />
          <T variant="display" accessibilityRole="header">
            {title}
          </T>
          <T variant="body" muted>
            {!server
              ? "Enter the address of your self-hosted Memos server. Without http:// or https://, the app tries https first. For a server on your home network, use your computer's network address, for example 192.168.1.20:5230."
              : setup
                ? "This server has no accounts yet. The first account you create becomes the administrator."
                : mode === "token"
                  ? "Paste a personal access token from Settings › Access tokens in Memos on the web."
                  : `Memos ${server.profile.version} at ${server.url}`}
          </T>
        </View>

        {!server ? (
          <View style={{ gap: space.lg }}>
            <Field
              label="Server address"
              value={url}
              onChangeText={setUrl}
              placeholder="memos.example.com or 192.168.1.20:5230"
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              keyboardType="url"
              textContentType="URL"
              autoComplete="url"
              returnKeyType="go"
              onSubmitEditing={connect}
            />
            <Button label="Continue" icon={Server} onPress={connect} loading={busy} disabled={!url.trim()} />
          </View>
        ) : (
          <View style={{ gap: space.lg }}>
            {mode === "token" ? (
              <Field
                label="Access token"
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                secureTextEntry
                placeholder="memos_pat_…"
                onSubmitEditing={submit}
              />
            ) : (
              <>
                <Field
                  label="Username"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete={mode === "signUp" ? "username-new" : "username"}
                  textContentType="username"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  submitBehavior="submit"
                />
                <View>
                  <Field
                    ref={passwordRef}
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={mode === "signUp" ? "new-password" : "current-password"}
                    textContentType={mode === "signUp" ? "newPassword" : "password"}
                    returnKeyType="go"
                    onSubmitEditing={submit}
                    style={{ paddingRight: 52 }}
                  />
                  <IconButton
                    icon={showPassword ? EyeOff : Eye}
                    label={showPassword ? "Hide password" : "Show password"}
                    onPress={() => setShowPassword((s) => !s)}
                    color={c.inkMuted}
                    style={{ position: "absolute", right: 0, bottom: 0 }}
                  />
                </View>
              </>
            )}

            {error ? <ErrorNote error={error} /> : null}

            <Button
              label={action}
              onPress={submit}
              loading={busy}
              disabled={mode === "token" ? !token.trim() : !username.trim() || !password}
            />

            <View style={{ gap: space.xs, alignItems: "flex-start" }}>
              {!setup && mode !== "token" && (
                <Button label="Use an access token instead" kind="quiet" compact onPress={() => setMode("token")} />
              )}
              {mode !== "signIn" && !setup && (
                <Button label="Sign in with a password" kind="quiet" compact onPress={() => setMode("signIn")} />
              )}
              {canSignUp && mode === "signIn" && (
                <Button label="Create an account" kind="quiet" compact onPress={() => setMode("signUp")} />
              )}
              <Button
                label="Use a different server"
                kind="quiet"
                compact
                onPress={() => {
                  setServer(null);
                  setError(null);
                }}
              />
            </View>
          </View>
        )}
        {!server && error ? <ErrorNote error={error} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** The mark: the word "memos" with a highlighter stroke behind it. */
export function Wordmark() {
  const c = useTheme();
  return (
    <View accessible accessibilityLabel="Memos" style={{ alignSelf: "flex-start", marginBottom: space.lg }}>
      <View
        style={{
          position: "absolute",
          left: -6,
          right: -8,
          top: 6,
          bottom: 2,
          backgroundColor: c.highlighter,
          borderTopLeftRadius: 4,
          borderBottomRightRadius: 4,
          borderTopRightRadius: 12,
          borderBottomLeftRadius: 12,
          transform: [{ rotate: "-1.5deg" }],
        }}
      />
      <T style={{ fontFamily: fonts.bodyBold, fontSize: type.title + 4, lineHeight: type.title * 1.4, color: c.onHighlighter }}>
        memos
      </T>
    </View>
  );
}
