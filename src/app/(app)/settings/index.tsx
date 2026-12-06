import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { KeyRound, LogOut, Server, UserRound, Webhook } from "lucide-react-native";
import { View } from "react-native";
import { VISIBILITY } from "@/components/MemoItem";
import { Chip, Row, Screen, Section, T } from "@/components/ui";
import { api, Visibility } from "@/lib/api";
import { useAuth, useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { ThemeMode, usePrefs } from "@/lib/prefs";
import { space } from "@/lib/theme";

export default function Settings() {
  const me = useMe();
  const qc = useQueryClient();
  const { signOut, baseUrl } = useAuth();
  const { themeMode, setThemeMode } = usePrefs();
  const general = useQuery({ queryKey: ["general", me.name], queryFn: () => api.generalSetting(me.name) });
  const profile = useQuery({ queryKey: ["instance"], queryFn: () => api.instanceProfile() });
  const current = (general.data?.memoVisibility as Visibility) || "PRIVATE";

  const setVisibility = async (v: Visibility) => {
    try {
      await api.updateGeneralSetting(me.name, { ...general.data, memoVisibility: v }, ["memoVisibility"]);
      await qc.invalidateQueries({ queryKey: ["general", me.name] });
    } catch (e: any) {
      notify("Couldn't save", e.message);
    }
  };

  return (
    <Screen title="Settings">
      <Section title="Appearance">
        <View style={{ flexDirection: "row", gap: space.sm }}>
          {(["system", "light", "dark"] as ThemeMode[]).map((m) => (
            <Chip key={m} label={m === "system" ? "Match phone" : m === "light" ? "Light" : "Dark"} selected={themeMode === m} onPress={() => setThemeMode(m)} />
          ))}
        </View>
      </Section>

      <Section title="New memos are visible to">
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          {(["PRIVATE", "PROTECTED", "PUBLIC"] as Visibility[]).map((v) => (
            <Chip key={v} label={VISIBILITY[v].label} selected={current === v} onPress={() => setVisibility(v)} />
          ))}
        </View>
        <T variant="small" muted>
          {VISIBILITY[current].hint}. You can change it for each memo while writing.
        </T>
      </Section>

      <View>
        <Row icon={UserRound} label="Account" detail="Name, photo, bio, email and password" onPress={() => router.push("/settings/account")} />
        <Row icon={KeyRound} label="Access tokens" detail="Let other apps and scripts use your account" onPress={() => router.push("/settings/tokens")} />
        <Row icon={Webhook} label="Webhooks" detail="Notify another service when your memos change" onPress={() => router.push("/settings/webhooks")} />
        <Row icon={Server} label="Server" detail={`${baseUrl}${profile.data ? `\nMemos ${profile.data.version}` : ""}`} />
        <Row
          icon={LogOut}
          label="Sign out"
          danger
          onPress={async () => {
            if (await confirm("Sign out?", "This phone forgets your session and its access token is revoked.", "Sign out")) await signOut();
          }}
        />
      </View>
    </Screen>
  );
}
