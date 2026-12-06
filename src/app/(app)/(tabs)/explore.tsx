import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Info, Plus, Search } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MemoStream from "@/components/MemoStream";
import { Chip, Empty, IconButton, T } from "@/components/ui";
import { api, memoId, Space } from "@/lib/api";
import { celString } from "@/lib/format";
import { fonts, space, type } from "@/lib/theme";

export default function Explore() {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<Space | null>(null);
  const spaces = useQuery({ queryKey: ["spaces"], queryFn: api.listSpaces });

  const filter = selected ? `space == ${celString(selected.name)} && parent == null` : "parent == null";

  const header = (
    <View style={{ paddingTop: insets.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.sm, paddingTop: space.md }}>
        <T
          accessibilityRole="header"
          style={{ fontFamily: fonts.bodyBold, fontSize: type.display, lineHeight: type.display * 1.2, flex: 1 }}
          numberOfLines={1}
        >
          {selected ? selected.title : "Explore"}
        </T>
        {selected ? (
          <IconButton
            icon={Info}
            label={`About ${selected.title}`}
            onPress={() => router.push({ pathname: "/spaces/[id]", params: { id: memoId(selected.name) } })}
          />
        ) : (
          <IconButton icon={Search} label="Search memos" onPress={() => router.push({ pathname: "/search", params: { scope: "all" } })} />
        )}
      </View>
      <T variant="small" muted style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        {selected
          ? selected.description || `${selected.memberCount ?? 1} members`
          : "Memos you can read on this server, from everyone."}
      </T>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm }}
      >
        <Chip label="Everyone" selected={!selected} onPress={() => setSelected(null)} />
        {spaces.data?.map((s) => (
          <Chip
            key={s.name}
            label={`${s.icon?.emoji ? `${s.icon.emoji} ` : ""}${s.title}`}
            selected={selected?.name === s.name}
            onPress={() => setSelected(s)}
          />
        ))}
        <Chip label="New space" icon={<Plus size={14} />} onPress={() => router.push("/spaces")} />
      </ScrollView>
    </View>
  );

  return (
    <MemoStream
      filter={filter}
      orderBy="create_time desc"
      showCreator
      header={header}
      empty={
        <Empty
          title={selected ? "This space is empty" : "Nothing to explore yet"}
          body={
            selected
              ? "Memos placed in this space show up here for every member."
              : "Memos shared with the workspace or made public appear here."
          }
        />
      }
    />
  );
}
