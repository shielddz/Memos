import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import {
  Bold,
  Camera,
  Check,
  Code,
  Hash,
  Image as ImageIcon,
  Link2,
  ListChecks,
  MapPin,
  Paperclip,
  UsersRound,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TextInputInstance,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AttachmentGrid } from "@/components/Attachments";
import { VISIBILITY } from "@/components/MemoItem";
import { Button, Chip, ErrorNote, IconButton, Loading, Screen, Sheet, SheetItem, T, Tag } from "@/components/ui";
import { api, Attachment, Location as MemoLocation, Memo, MemoRelation, memoId, Space, Visibility } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { pickFiles, pickPhotos, takePhoto } from "@/lib/files";
import { celString } from "@/lib/format";
import { useMyStats } from "@/lib/memos";
import { MEMOS } from "@/lib/query";
import { appendTag, tagsIn } from "@/lib/tags";
import { fonts, space, TOUCH, type, useTheme } from "@/lib/theme";
import { goBack } from "@/lib/nav";

export default function Compose() {
  const me = useMe();
  const params = useLocalSearchParams<{ edit?: string; template?: string; space?: string }>();
  const editing = params.edit ? `memos/${params.edit}` : null;
  const existing = useQuery({
    queryKey: [MEMOS, "detail", editing],
    queryFn: () => api.getMemo(editing!),
    enabled: !!editing,
  });
  const settings = useQuery({ queryKey: ["general", me.name], queryFn: () => api.generalSetting(me.name) });

  if (editing ? !existing.data : settings.isLoading) {
    return (
      <Screen title={editing ? "Edit memo" : "New memo"}>
        {existing.error ? <ErrorNote error={existing.error} onRetry={() => existing.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const preferred = settings.data?.memoVisibility as Visibility | undefined;
  return (
    <Editor
      memo={existing.data}
      template={params.template}
      initialSpace={params.space ? `spaces/${params.space}` : undefined}
      defaultVisibility={preferred && preferred in VISIBILITY && preferred !== "SPACE" ? preferred : "PRIVATE"}
    />
  );
}

function Editor({
  memo,
  template,
  initialSpace,
  defaultVisibility,
}: {
  memo?: Memo;
  template?: string;
  initialSpace?: string;
  defaultVisibility: Visibility;
}) {
  const c = useTheme();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const editing = memo?.name ?? null;
  const spaces = useQuery({ queryKey: ["spaces"], queryFn: api.listSpaces });

  const startText = memo?.content ?? (template === "checklist" ? "- [ ] " : "");
  const [content, setContent] = useState(startText);
  const [visibility, setVisibility] = useState<Visibility>(memo?.visibility ?? (initialSpace ? "SPACE" : defaultVisibility));
  const [memoSpace, setMemoSpace] = useState<string | undefined>(memo ? memo.space : initialSpace);
  const [attachments, setAttachments] = useState<Attachment[]>(memo?.attachments ?? []);
  const [relations, setRelations] = useState<MemoRelation[]>(
    memo?.relations?.filter((r) => r.memo.name === memo.name) ?? [],
  );
  const [location, setLocation] = useState<MemoLocation | undefined>(memo?.location);
  const [selection, setSelection] = useState({ start: startText.length, end: startText.length });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(template === "photo");
  const [sheet, setSheet] = useState<null | "visibility" | "attach" | "link" | "space">(null);
  const input = useRef<TextInputInstance>(null);

  // Tags you've used before, most used first, minus the ones already in this memo.
  const stats = useMyStats();
  const used = useMemo(() => tagsIn(content), [content]);
  const suggestedTags = Object.entries(stats.data?.tagCounts ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t)
    .filter((t) => !used.has(t.toLowerCase()));

  const addTag = (tag: string) => {
    const next = appendTag(content, tag);
    setContent(next);
    setSelection({ start: next.length, end: next.length });
    if (Platform.OS === "web") {
      const el = input.current as unknown as { setSelectionRange?: (a: number, b: number) => void } | null;
      requestAnimationFrame(() => el?.setSelectionRange?.(next.length, next.length));
    }
  };

  const attach = async (fn: () => Promise<Attachment[]>) => {
    setSheet(null);
    setUploading(true);
    try {
      const added = await fn();
      setAttachments((a) => [...a, ...added]);
    } catch (e: any) {
      notify("Upload failed", e.message);
    } finally {
      setUploading(false);
    }
  };

  // "New memo with a photo" opens the picker straight away.
  useEffect(() => {
    if (template !== "photo") return;
    pickPhotos()
      .then((added) => setAttachments((a) => [...a, ...added]))
      .catch((e) => notify("Upload failed", e.message))
      .finally(() => setUploading(false));
  }, [template]);

  const insert = (before: string, after = "", linePrefix = false) => {
    let { start, end } = selection;
    // React Native Web doesn't report selection changes while typing; ask the DOM.
    const el = input.current as unknown as { selectionStart?: number; selectionEnd?: number; setSelectionRange?: (a: number, b: number) => void } | null;
    if (Platform.OS === "web" && typeof el?.selectionStart === "number") {
      start = el.selectionStart;
      end = el.selectionEnd ?? start;
    }
    const s = start;
    let prefix = before;
    if (linePrefix) {
      // Start a new line unless the cursor already sits at the start of one.
      const atLineStart = s === 0 || content[s - 1] === "\n";
      prefix = (atLineStart ? "" : "\n") + before;
    }
    const selected = content.slice(start, end);
    const next = content.slice(0, s) + prefix + selected + after + content.slice(end);
    const cursor = s + prefix.length + selected.length + (selected ? after.length : 0);
    setContent(next);
    setSelection({ start: cursor, end: cursor });
    input.current?.focus();
    if (Platform.OS === "web") requestAnimationFrame(() => el?.setSelectionRange?.(cursor, cursor));
  };

  const addLocation = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error("Location access is off. Turn it on in Android settings to tag memos with a place.");
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let placeholder = "";
      try {
        const [place] = await Location.reverseGeocodeAsync(pos.coords);
        placeholder = [place?.name, place?.city].filter(Boolean).join(", ");
      } catch {
        // Reverse geocoding is best effort.
      }
      setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, placeholder });
    } catch (e: any) {
      notify("Couldn't get your location", e.message);
    }
  };

  const dirty = editing ? content !== memo?.content : content.trim().length > 0 || attachments.length > 0;

  const close = async () => {
    if (dirty && !(await confirm("Discard this memo?", "Your changes haven't been saved.", "Discard"))) return;
    goBack();
  };

  const save = async () => {
    if (!content.trim() && attachments.length === 0) return;
    setSaving(true);
    try {
      const rels = relations.map((r) => ({ ...r, memo: { name: editing ?? "" } }));
      const body: Partial<Memo> = {
        content,
        visibility,
        attachments: attachments.map((a) => ({ name: a.name }) as Attachment),
        relations: rels,
        location,
        ...(memoSpace ? { space: memoSpace } : {}),
      };
      if (editing) {
        const paths = ["content", "visibility", "attachments", "relations", "location"];
        if (memoSpace !== memo?.space) paths.push("space");
        await api.updateMemo({ ...body, name: editing, space: memoSpace }, paths);
      } else {
        await api.createMemo(body);
      }
      await qc.invalidateQueries({ queryKey: [MEMOS] });
      void qc.invalidateQueries({ queryKey: ["stats"] });
      goBack();
    } catch (e: any) {
      notify(editing ? "Couldn't save the memo" : "Couldn't post the memo", e.message);
      setSaving(false);
    }
  };

  const Vis = VISIBILITY[visibility].icon;
  const spaceInfo = spaces.data?.find((s) => s.name === memoSpace);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <IconButton icon={X} label="Close without saving" onPress={close} />
        <T variant="uiBold" style={{ flex: 1 }} accessibilityRole="header">
          {editing ? "Edit memo" : "New memo"}
        </T>
        <Button
          label={editing ? "Save" : "Post"}
          compact
          loading={saving}
          disabled={(!content.trim() && attachments.length === 0) || uploading}
          onPress={save}
        />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, flexGrow: 1 }}>
        <TextInput
          ref={input}
          value={content}
          onChangeText={setContent}
          selection={Platform.OS === "web" ? undefined : selection}
          onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
          multiline
          autoFocus={template !== "photo"}
          placeholder="What's on your mind? Markdown works: **bold**, - [ ] tasks, #tags"
          placeholderTextColor={c.inkMuted}
          accessibilityLabel="Memo text"
          textAlignVertical="top"
          style={{
            // Fill the free space so tapping anywhere below the text lands in the editor.
            flexGrow: 1,
            minHeight: 160,
            fontFamily: fonts.body,
            fontSize: type.lead,
            lineHeight: type.lead * 1.55,
            color: c.ink,
            padding: 0,
          }}
        />

        {uploading && <Loading label="Uploading" />}
        {attachments.length > 0 && (
          <AttachmentGrid attachments={attachments} onRemove={(a) => setAttachments((all) => all.filter((x) => x.name !== a.name))} />
        )}

        {(location || relations.length > 0) && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {location && (
              <Chip
                label={location.placeholder || "Current location"}
                icon={<MapPin size={14} color={c.ink} />}
                onPress={() => setLocation(undefined)}
              />
            )}
            {relations.map((r) => (
              <Chip
                key={r.relatedMemo.name}
                label={(r.relatedMemo.snippet || memoId(r.relatedMemo.name)).slice(0, 28)}
                icon={<Link2 size={14} color={c.ink} />}
                onPress={() => setRelations((all) => all.filter((x) => x.relatedMemo.name !== r.relatedMemo.name))}
              />
            ))}
            <T variant="caption" muted style={{ width: "100%" }}>
              Tap a chip to remove it.
            </T>
          </View>
        )}
      </ScrollView>

      {suggestedTags.length > 0 && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Suggested tags"
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.suggestions}
        >
          {suggestedTags.map((t) => (
            <Tag key={t} tag={t} label={`Add tag ${t}`} onPress={() => addTag(t)} />
          ))}
        </ScrollView>
      )}

      <View style={[styles.toolbar, { borderTopColor: c.rule, paddingBottom: Math.max(insets.bottom, space.xs) }]}>
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: "center" }}>
          <IconButton icon={ListChecks} label="Add a task" onPress={() => insert("- [ ] ", "", true)} />
          <IconButton icon={Hash} label="Add a tag" onPress={() => insert("#")} />
          <IconButton icon={Bold} label="Bold" onPress={() => insert("**", "**")} />
          <IconButton icon={Code} label="Code" onPress={() => insert("`", "`")} />
          <IconButton icon={Paperclip} label="Attach photo or file" onPress={() => setSheet("attach")} />
          <IconButton icon={Link2} label="Link another memo" onPress={() => setSheet("link")} />
          <IconButton icon={MapPin} label={location ? "Remove location" : "Add location"} active={!!location} onPress={() => (location ? setLocation(undefined) : addLocation())} />
          {!!spaces.data?.length && (
            <IconButton icon={UsersRound} label="Choose space" active={!!memoSpace} onPress={() => setSheet("space")} />
          )}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Visibility: ${VISIBILITY[visibility].label}. Change`}
          onPress={() => setSheet("visibility")}
          style={[styles.vis, { borderColor: c.border }]}
        >
          <Vis size={16} color={c.ink} />
          <T variant="small" style={{ fontFamily: fonts.uiBold }}>
            {visibility === "SPACE" && spaceInfo ? spaceInfo.title : VISIBILITY[visibility].label}
          </T>
        </Pressable>
      </View>

      <Sheet visible={sheet === "visibility"} onClose={() => setSheet(null)} title="Who can read this?">
        {(Object.keys(VISIBILITY) as Visibility[])
          .filter((v) => v !== "SPACE" || memoSpace)
          .map((v) => {
            const Icon = VISIBILITY[v].icon;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ checked: v === visibility }}
                onPress={() => {
                  setVisibility(v);
                  setSheet(null);
                }}
                style={({ pressed }) => [styles.option, { backgroundColor: pressed ? c.sunken : "transparent" }]}
              >
                <Icon size={20} color={c.ink} />
                <View style={{ flex: 1 }}>
                  <T variant="uiBold">{VISIBILITY[v].label}</T>
                  <T variant="small" muted>
                    {VISIBILITY[v].hint}
                  </T>
                </View>
                {v === visibility && <Check size={20} color={c.ink} />}
              </Pressable>
            );
          })}
      </Sheet>

      <Sheet visible={sheet === "attach"} onClose={() => setSheet(null)} title="Attach">
        <SheetItem icon={ImageIcon} label="Photos and videos" onPress={() => attach(pickPhotos)} />
        {Platform.OS !== "web" && <SheetItem icon={Camera} label="Take a photo" onPress={() => attach(takePhoto)} />}
        <SheetItem icon={Paperclip} label="File" onPress={() => attach(pickFiles)} />
      </Sheet>

      <Sheet visible={sheet === "space"} onClose={() => setSheet(null)} title="Place in a space">
        <SpaceOption
          label="No space"
          hint="Keep it on your own timeline"
          checked={!memoSpace}
          onPress={() => {
            setMemoSpace(undefined);
            if (visibility === "SPACE") setVisibility("PRIVATE");
            setSheet(null);
          }}
        />
        {spaces.data?.map((s: Space) => (
          <SpaceOption
            key={s.name}
            label={`${s.icon?.emoji ? `${s.icon.emoji} ` : ""}${s.title}`}
            hint={s.description}
            checked={memoSpace === s.name}
            onPress={() => {
              setMemoSpace(s.name);
              setVisibility("SPACE");
              setSheet(null);
            }}
          />
        ))}
      </Sheet>

      <LinkMemoSheet
        visible={sheet === "link"}
        onClose={() => setSheet(null)}
        exclude={[editing ?? "", ...relations.map((r) => r.relatedMemo.name)]}
        onPick={(m) => {
          setRelations((all) => [...all, { memo: { name: editing ?? "" }, relatedMemo: { name: m.name, snippet: m.snippet }, type: "REFERENCE" }]);
          setSheet(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function SpaceOption({ label, hint, checked, onPress }: { label: string; hint?: string; checked: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, { backgroundColor: pressed ? c.sunken : "transparent" }]}
    >
      <View style={{ flex: 1 }}>
        <T variant="uiBold">{label}</T>
        {hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
      {checked && <Check size={20} color={c.ink} />}
    </Pressable>
  );
}

function LinkMemoSheet({
  visible,
  onClose,
  onPick,
  exclude,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (m: Memo) => void;
  exclude: string[];
}) {
  const c = useTheme();
  const [q, setQ] = useState("");
  const results = useQuery({
    queryKey: [MEMOS, "link-search", q],
    queryFn: () =>
      api.listMemos({ filter: q.trim() ? `parent == null && content.contains(${celString(q.trim())})` : "parent == null", pageSize: 20 }),
    enabled: visible,
  });
  return (
    <Sheet visible={visible} onClose={onClose} title="Link a memo">
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search your memos"
        placeholderTextColor={c.inkMuted}
        accessibilityLabel="Search memos to link"
        autoCorrect={false}
        style={{
          minHeight: TOUCH,
          borderWidth: 1.5,
          borderColor: c.border,
          borderRadius: 10,
          paddingHorizontal: space.md,
          color: c.ink,
          fontFamily: fonts.ui,
          fontSize: type.body,
          marginBottom: space.sm,
        }}
      />
      {results.isLoading && <Loading />}
      {results.data?.memos
        ?.filter((m) => !exclude.includes(m.name))
        .map((m) => (
          <Pressable
            key={m.name}
            accessibilityRole="button"
            onPress={() => onPick(m)}
            style={({ pressed }) => [styles.option, { backgroundColor: pressed ? c.sunken : "transparent" }]}
          >
            <Link2 size={18} color={c.inkMuted} />
            <T numberOfLines={2} style={{ flex: 1 }}>
              {m.snippet || m.content}
            </T>
          </Pressable>
        ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.xs,
    paddingRight: space.lg,
    paddingTop: space.sm,
    minHeight: 56 + space.sm,
  },
  suggestions: {
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.xs,
    paddingRight: space.md,
    gap: space.sm,
  },
  vis: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: TOUCH + 8,
    paddingHorizontal: space.sm,
    borderRadius: 12,
  },
});
