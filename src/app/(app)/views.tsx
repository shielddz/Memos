import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, Chip, Empty, ErrorNote, Field, IconButton, Loading, Screen, Sheet, T } from "@/components/ui";
import { api, MemoView } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { celString } from "@/lib/format";
import { space, useTheme } from "@/lib/theme";

const PRESETS = [
  { label: "Open tasks", filter: "has_incomplete_tasks == true" },
  { label: "Has links", filter: "has_link == true" },
  { label: "Has code", filter: "has_code == true" },
  { label: "Pinned", filter: "pinned == true" },
  { label: "Last 7 days", filter: 'created_ts > now - duration("168h")' },
];

export default function Views() {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const key = ["views", me.name];
  const views = useQuery({ queryKey: key, queryFn: () => api.listViews(me.name) });
  const [editing, setEditing] = useState<Partial<MemoView> | null>(null);

  const save = useMutation({
    mutationFn: (v: Partial<MemoView>) => {
      const body = { title: v.title!.trim(), filter: v.filter!.trim(), icon: v.icon?.emoji ? { emoji: v.icon.emoji } : undefined };
      return v.name ? api.updateView({ ...body, name: v.name } as MemoView) : api.createView(me.name, body);
    },
    onSuccess: () => {
      setEditing(null);
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => notify("Couldn't save the view", e.message),
  });

  const remove = async (v: MemoView) => {
    if (!(await confirm(`Delete “${v.title}”?`, "The memos stay; only this saved filter is removed.", "Delete"))) return;
    await api.deleteView(v.name).catch((e) => notify("Couldn't delete", e.message));
    void qc.invalidateQueries({ queryKey: key });
  };

  return (
    <Screen
      title="Views"
      actions={<IconButton icon={Plus} label="New view" onPress={() => setEditing({ title: "", filter: "" })} />}
    >
      <T variant="body" muted>
        Views are saved filters. They appear as chips at the top of your memos page.
      </T>
      {views.isLoading && <Loading />}
      {views.error ? <ErrorNote error={views.error} onRetry={() => views.refetch()} /> : null}
      {views.data?.length === 0 && (
        <Empty
          title="No views yet"
          body="Make one for a tag you use a lot, or for memos with open tasks."
          action={<Button label="New view" icon={Plus} onPress={() => setEditing({ title: "", filter: "" })} />}
        />
      )}
      {views.data?.map((v) => (
        <View key={v.name} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, borderBottomWidth: 0.5, borderBottomColor: c.rule, paddingBottom: space.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="uiBold">
              {v.icon?.emoji ? `${v.icon.emoji}  ` : ""}
              {v.title}
            </T>
            <T variant="caption" muted style={{ fontFamily: "monospace" }}>
              {v.filter}
            </T>
          </View>
          <IconButton icon={Pencil} label={`Edit ${v.title}`} size={20} onPress={() => setEditing(v)} />
          <IconButton icon={Trash2} label={`Delete ${v.title}`} size={20} color={c.inkMuted} onPress={() => remove(v)} />
        </View>
      ))}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.name ? "Edit view" : "New view"}>
        {editing && <ViewForm value={editing} onChange={setEditing} />}
        <Button
          label={editing?.name ? "Save view" : "Create view"}
          loading={save.isPending}
          disabled={!editing?.title?.trim() || !editing?.filter?.trim()}
          onPress={() => editing && save.mutate(editing)}
          style={{ marginTop: space.md }}
        />
      </Sheet>
    </Screen>
  );
}

function ViewForm({ value, onChange }: { value: Partial<MemoView>; onChange: (v: Partial<MemoView>) => void }) {
  const [tag, setTag] = useState("");
  return (
    <View style={{ gap: space.md }}>
      <Field label="Name" value={value.title} onChangeText={(title) => onChange({ ...value, title })} placeholder="Work" />
      <Field
        label="Emoji"
        value={value.icon?.emoji ?? ""}
        onChangeText={(emoji) => onChange({ ...value, icon: { emoji } })}
        placeholder="💼"
        hint="Optional"
      />
      <Field
        label="Filter"
        value={value.filter}
        onChangeText={(filter) => onChange({ ...value, filter })}
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        placeholder={'"work" in tags'}
        hint="A Memos filter expression. Start from a preset below."
        style={{ fontFamily: "monospace", minHeight: 72, paddingTop: 12 }}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {PRESETS.map((p) => (
          <Chip key={p.label} label={p.label} onPress={() => onChange({ ...value, filter: p.filter, title: value.title || p.label })} />
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field label="Or filter by tag" value={tag} onChangeText={setTag} autoCapitalize="none" placeholder="travel" />
        </View>
        <Button
          label="Use tag"
          kind="secondary"
          compact
          disabled={!tag.trim()}
          onPress={() => {
            const t = tag.trim().replace(/^#/, "");
            onChange({ ...value, filter: `${celString(t)} in tags`, title: value.title || `#${t}` });
          }}
        />
      </View>
    </View>
  );
}
