import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Camera, ListChecks, Search, SlidersHorizontal } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MemoStream from "@/components/MemoStream";
import { Chip, Empty, IconButton, T } from "@/components/ui";
import { api, MemoView } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { celString } from "@/lib/format";
import { fonts, space, TOUCH, type, useTheme } from "@/lib/theme";

export default function Home() {
  const c = useTheme();
  const me = useMe();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<MemoView | null>(null);
  const views = useQuery({ queryKey: ["views", me.name], queryFn: () => api.listViews(me.name) });

  const base = `creator == ${celString(me.name)} && parent == null`;
  const filter = view ? `${base} && (${view.filter})` : base;

  // Fixed above the list so the title and view chips stay put while memos scroll.
  const header = (
    <View style={{ paddingTop: insets.top, backgroundColor: c.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.rule }}>
      <View style={styles.top}>
        <T
          accessibilityRole="header"
          style={{ fontFamily: fonts.bodyBold, fontSize: type.display, lineHeight: type.display * 1.2, flex: 1 }}
        >
          {view ? view.title : "Memos"}
        </T>
        <IconButton icon={Search} label="Search memos" onPress={() => router.push("/search")} />
        <IconButton icon={SlidersHorizontal} label="Manage views" onPress={() => router.push("/views")} />
      </View>
      {!!views.data?.length && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm }}
        >
          <Chip label="All" selected={!view} onPress={() => setView(null)} />
          {views.data.map((v) => (
            <Chip
              key={v.name}
              label={`${v.icon?.emoji ? `${v.icon.emoji} ` : ""}${v.title}`}
              selected={view?.name === v.name}
              onPress={() => setView(view?.name === v.name ? null : v)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      {header}
      <MemoStream
        filter={filter}
        orderBy="pinned desc, create_time desc"
        bottomInset={TOUCH + space.xl}
        empty={
          view ? (
            <Empty title="Nothing here" body={`No memos match “${view.title}” right now.`} />
          ) : (
            <Empty
              title="Write your first memo"
              body="Memos are quick Markdown notes: thoughts, links, checklists, photos. Tap the bar below to start one."
            />
          )
        }
      />
      <CaptureBar />
    </View>
  );
}

/** Always-there capture strip, docked above the tab bar. */
function CaptureBar() {
  const c = useTheme();
  return (
    <View style={[styles.capture, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Write a memo"
        onPress={() => router.push("/compose")}
        style={{ flex: 1, minHeight: TOUCH, justifyContent: "center", paddingLeft: space.lg }}
      >
        <T variant="body" muted>
          Write a memo…
        </T>
      </Pressable>
      <IconButton
        icon={ListChecks}
        label="New checklist"
        onPress={() => router.push({ pathname: "/compose", params: { template: "checklist" } })}
      />
      <IconButton
        icon={Camera}
        label="New memo with a photo"
        onPress={() => router.push({ pathname: "/compose", params: { template: "photo" } })}
      />
    </View>
  );
}


const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  capture: {
    position: "absolute",
    left: space.md,
    right: space.md,
    bottom: space.md,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1.5,
    paddingRight: space.xs,
    elevation: 3,
    shadowColor: "#0A0C1E",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
