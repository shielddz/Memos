import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Copy, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, Chip, ErrorNote, Field, IconButton, Loading, Screen, Sheet, T } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth, useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { relativeTime } from "@/lib/format";
import { fonts, space, useTheme } from "@/lib/theme";

export default function Tokens() {
  const c = useTheme();
  const me = useMe();
  const { state } = useAuth();
  const qc = useQueryClient();
  const key = ["tokens", me.name];
  const tokens = useQuery({ queryKey: key, queryFn: () => api.listTokens(me.name) });
  const [creating, setCreating] = useState(false);
  const [description, setDescription] = useState("");
  const [days, setDays] = useState(0);
  const [created, setCreated] = useState<string | null>(null);
  const thisDevice = state.status === "signedIn" ? state.tokenName : null;

  const create = useMutation({
    mutationFn: () => api.createToken(me.name, description.trim(), days),
    onSuccess: (r) => {
      setCreated(r.token);
      setDescription("");
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => notify("Couldn't create the token", e.message),
  });

  return (
    <Screen title="Access tokens" actions={<IconButton icon={Plus} label="New token" onPress={() => setCreating(true)} />}>
      <T variant="body" muted>
        Tokens let scripts and other apps act as you. Anyone with a token can read and change your memos, so revoke the ones you no longer use.
      </T>
      {tokens.isLoading && <Loading />}
      {tokens.error ? <ErrorNote error={tokens.error} /> : null}
      {tokens.data?.map((t) => (
        <View key={t.name} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, borderBottomWidth: 0.5, borderBottomColor: c.rule, paddingBottom: space.sm }}>
          <View style={{ flex: 1 }}>
            <T variant="uiBold">{t.description || "Untitled token"}{t.name === thisDevice ? "  (this phone)" : ""}</T>
            <T variant="caption" muted>
              {t.createTime ? `Created ${relativeTime(t.createTime)}` : ""}
              {t.lastUseTime ? `, used ${relativeTime(t.lastUseTime)}` : ""}
              {t.expireTime ? `, expires ${new Date(t.expireTime).toLocaleDateString()}` : ", never expires"}
            </T>
          </View>
          {t.name !== thisDevice && (
            <IconButton
              icon={Trash2}
              label={`Revoke ${t.description || "token"}`}
              color={c.inkMuted}
              size={20}
              onPress={async () => {
                if (!(await confirm("Revoke this token?", "Anything using it stops working right away.", "Revoke"))) return;
                await api.deleteToken(t.name).catch((e) => notify("Couldn't revoke", e.message));
                void qc.invalidateQueries({ queryKey: key });
              }}
            />
          )}
        </View>
      ))}

      <Sheet visible={creating} onClose={() => { setCreating(false); setCreated(null); }} title={created ? "Copy your token" : "New access token"}>
        {created ? (
          <View style={{ gap: space.md }}>
            <T variant="body" muted>
              This is the only time the token is shown. Copy it somewhere safe.
            </T>
            <T selectable style={{ fontFamily: fonts.mono, backgroundColor: c.sunken, padding: space.md, borderRadius: 8 }}>
              {created}
            </T>
            <Button label="Copy token" icon={Copy} onPress={() => Clipboard.setStringAsync(created).then(() => notify("Token copied"))} />
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            <Field label="What is it for?" value={description} onChangeText={setDescription} placeholder="Backup script" />
            <T variant="uiBold">Expires</T>
            <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
              {[[0, "Never"], [30, "30 days"], [90, "90 days"], [365, "1 year"]].map(([d, l]) => (
                <Chip key={d} label={String(l)} selected={days === d} onPress={() => setDays(Number(d))} />
              ))}
            </View>
            <Button label="Create token" loading={create.isPending} disabled={!description.trim()} onPress={() => create.mutate()} />
          </View>
        )}
      </Sheet>
    </Screen>
  );
}
