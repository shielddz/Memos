import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, Empty, ErrorNote, Field, IconButton, Loading, Screen, Sheet, T } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { space, useTheme } from "@/lib/theme";

export default function Webhooks() {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const key = ["webhooks", me.name];
  const hooks = useQuery({ queryKey: key, queryFn: () => api.listWebhooks(me.name) });
  const [creating, setCreating] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");

  const create = useMutation({
    mutationFn: () => api.createWebhook(me.name, url.trim(), title.trim()),
    onSuccess: () => {
      setCreating(false);
      setUrl("");
      setTitle("");
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => notify("Couldn't add the webhook", e.message),
  });

  return (
    <Screen title="Webhooks" actions={<IconButton icon={Plus} label="Add webhook" onPress={() => setCreating(true)} />}>
      <T variant="body" muted>
        Memos sends a POST request to each address when you create, update or delete a memo.
      </T>
      {hooks.isLoading && <Loading />}
      {hooks.error ? <ErrorNote error={hooks.error} /> : null}
      {hooks.data?.length === 0 && <Empty title="No webhooks" action={<Button label="Add webhook" icon={Plus} onPress={() => setCreating(true)} />} />}
      {hooks.data?.map((h) => (
        <View key={h.name} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, borderBottomWidth: 0.5, borderBottomColor: c.rule, paddingBottom: space.sm }}>
          <View style={{ flex: 1 }}>
            <T variant="uiBold">{h.displayName || "Webhook"}</T>
            <T variant="caption" muted numberOfLines={1}>
              {h.url}
            </T>
          </View>
          <IconButton
            icon={Trash2}
            label={`Remove ${h.displayName || h.url}`}
            color={c.inkMuted}
            size={20}
            onPress={async () => {
              if (!(await confirm("Remove this webhook?", h.url, "Remove"))) return;
              await api.deleteWebhook(h.name).catch((e) => notify("Couldn't remove", e.message));
              void qc.invalidateQueries({ queryKey: key });
            }}
          />
        </View>
      ))}
      <Sheet visible={creating} onClose={() => setCreating(false)} title="Add webhook">
        <View style={{ gap: space.md }}>
          <Field label="Name" value={title} onChangeText={setTitle} placeholder="Home automation" />
          <Field label="URL" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="https://example.com/hook" />
          <Button label="Add webhook" loading={create.isPending} disabled={!/^https?:\/\//.test(url.trim())} onPress={() => create.mutate()} />
        </View>
      </Sheet>
    </Screen>
  );
}
