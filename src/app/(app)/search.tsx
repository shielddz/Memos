import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Search as SearchIcon, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import MemoStream from "@/components/MemoStream";
import { Chip, Empty, IconButton, Screen, T, Tag } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { celString } from "@/lib/format";
import { fonts, space, TOUCH, type, useTheme } from "@/lib/theme";

const QUICK = [
  { key: "open", label: "Open tasks", cel: "has_incomplete_tasks == true" },
  { key: "tasks", label: "Checklists", cel: "has_task_list == true" },
  { key: "links", label: "Links", cel: "has_link == true" },
  { key: "code", label: "Code", cel: "has_code == true" },
  { key: "images", label: "Images", cel: "has_image == true" },
  { key: "files", label: "Attachments", cel: "has_attachments == true" },
  { key: "place", label: "With location", cel: "has_location == true" },
  { key: "pinned", label: "Pinned", cel: "pinned == true" },
];

export default function Search() {
  const c = useTheme();
  const me = useMe();
  const params = useLocalSearchParams<{ tag?: string; scope?: string }>();
  const [everyone, setEveryone] = useState(params.scope === "all");
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | undefined>(params.tag);
  const [quick, setQuick] = useState<string[]>([]);
  const stats = useQuery({
    queryKey: ["stats", "tags", me.name],
    queryFn: () => api.userStats(me.name, `creator == ${celString(me.name)} && parent == null`),
  });

  // Search as you type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const parts = [everyone ? "parent == null" : `creator == ${celString(me.name)} && parent == null`];
  if (query) parts.push(`content.contains(${celString(query)})`);
  if (tag) parts.push(`${celString(tag)} in tags`);
  for (const k of quick) parts.push(QUICK.find((q) => q.key === k)!.cel);
  const active = !!query || !!tag || quick.length > 0;

  const tags = Object.entries(stats.data?.tagCounts ?? {}).sort((a, b) => b[1] - a[1]);

  const header = (
    <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: c.border, borderRadius: 999, backgroundColor: c.surface, paddingLeft: space.md }}>
        <SearchIcon size={18} color={c.inkMuted} />
        <TextInput
          value={text}
          onChangeText={setText}
          autoFocus={!params.tag}
          placeholder="Search words in memos"
          placeholderTextColor={c.inkMuted}
          accessibilityLabel="Search words in memos"
          returnKeyType="search"
          onSubmitEditing={() => setQuery(text.trim())}
          autoCorrect={false}
          style={{ flex: 1, minHeight: TOUCH, paddingHorizontal: space.sm, color: c.ink, fontFamily: fonts.ui, fontSize: type.body }}
        />
        {!!text && <IconButton icon={X} label="Clear search" onPress={() => setText("")} size={18} />}
      </View>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Chip label="My memos" selected={!everyone} onPress={() => setEveryone(false)} />
        <Chip label="Everyone's" selected={everyone} onPress={() => setEveryone(true)} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {QUICK.map((q) => (
          <Chip
            key={q.key}
            label={q.label}
            selected={quick.includes(q.key)}
            onPress={() => setQuick((all) => (all.includes(q.key) ? all.filter((k) => k !== q.key) : [...all, q.key]))}
          />
        ))}
      </ScrollView>
      {tags.length > 0 && (
        <View style={{ gap: space.sm }}>
          <T variant="small" muted>
            Tags
          </T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, rowGap: space.md }}>
            {tags.map(([t]) => (
              <Tag key={t} tag={t} selected={tag === t} onPress={() => setTag(tag === t ? undefined : t)} />
            ))}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <Screen title={tag ? `#${tag}` : "Search"} scroll={false}>
      <MemoStream
        filter={parts.join(" && ")}
        orderBy="create_time desc"
        showCreator={everyone}
        header={header}
        empty={
          active ? (
            <Empty title="No matches" body="Try fewer words, or clear a filter." />
          ) : (
            <Empty title="Find anything" body="Type a word, pick a tag, or narrow down with the filters above." />
          )
        }
      />
    </Screen>
  );
}
