import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Archive,
  CalendarDays,
  LayoutGrid,
  Paperclip,
  Settings,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Heatmap from "@/components/Heatmap";
import { Avatar, Row, Section, T, Tag } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { formatBytes } from "@/lib/format";
import { MEMOS } from "@/lib/query";
import { fonts, space, type, useTheme } from "@/lib/theme";

export default function You() {
  const c = useTheme();
  const me = useMe();
  const insets = useSafeAreaInsets();
  const stats = useQuery({
    queryKey: ["stats", MEMOS, me.name],
    queryFn: () => api.userStats(me.name, `creator == "${me.name}" && parent == null`),
  });
  const s = stats.data;
  const tags = Object.entries(s?.tagCounts ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <ScrollView
      style={{ backgroundColor: c.paper }}
      contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl }}
    >
      <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
        <Avatar user={me} size={64} />
        <View style={{ flex: 1 }}>
          <T accessibilityRole="header" style={{ fontFamily: fonts.bodyBold, fontSize: type.title, lineHeight: type.title * 1.25 }}>
            {me.displayName || me.username}
          </T>
          <T variant="small" muted>
            @{me.username}
            {me.role === "ADMIN" ? "   Administrator" : ""}
          </T>
        </View>
      </View>
      {me.description ? <T variant="body">{me.description}</T> : null}

      <View style={{ flexDirection: "row", gap: space.xl }}>
        <Stat value={s?.totalMemoCount} label="memos" />
        <Stat value={tags.length} label="tags" />
        <Stat value={s?.memoTypeStats?.undoCount ?? 0} label="with open tasks" />
      </View>

      <Section title="Activity">
        <Heatmap
          timestamps={s?.memoCreatedTimestamps ?? []}
          onDay={(day) => router.push({ pathname: "/calendar", params: { day } })}
        />
      </Section>

      {tags.length > 0 && (
        <Section title="Tags">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, rowGap: space.md }}>
            {tags.map(([tag, n]) => (
              <View key={tag} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Tag tag={tag} onPress={() => router.push({ pathname: "/search", params: { tag } })} />
                <T variant="caption" muted>
                  {n}
                </T>
              </View>
            ))}
          </View>
        </Section>
      )}

      <View>
        <Row icon={CalendarDays} label="Calendar" detail="Browse memos by day" onPress={() => router.push("/calendar")} />
        <Row icon={SlidersHorizontal} label="Views" detail="Saved filters shown on your memos page" onPress={() => router.push("/views")} />
        <Row icon={UsersRound} label="Spaces" detail="Shared timelines with other people" onPress={() => router.push("/spaces")} />
        <Row
          icon={Paperclip}
          label="Attachments"
          detail={s?.attachmentStorageBytes ? `${formatBytes(s.attachmentStorageBytes)} stored` : "Files and photos you uploaded"}
          onPress={() => router.push("/attachments")}
        />
        <Row icon={Archive} label="Archived" detail="Memos you put away" onPress={() => router.push("/archived")} />
        {me.role === "ADMIN" && (
          <Row icon={LayoutGrid} label="Members" detail="Accounts on this server" onPress={() => router.push("/settings/members")} />
        )}
        <Row icon={Settings} label="Settings" detail="Account, preferences, tokens, webhooks" onPress={() => router.push("/settings")} />
      </View>
    </ScrollView>
  );
}

function Stat({ value, label }: { value?: number; label: string }) {
  return (
    <View>
      <T style={{ fontFamily: "Literata_700Bold", fontSize: type.title, lineHeight: type.title * 1.2 }}>{value ?? "–"}</T>
      <T variant="small" muted>
        {label}
      </T>
    </View>
  );
}
