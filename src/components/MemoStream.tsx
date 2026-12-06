import { useInfiniteQuery } from "@tanstack/react-query";
import { ReactElement, useMemo } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { api, Memo, State } from "@/lib/api";
import { dayKey, dayLabel } from "@/lib/format";
import { MEMOS } from "@/lib/query";
import { fonts, space, type, useTheme } from "@/lib/theme";
import MemoItem from "./MemoItem";
import { ErrorNote, T } from "./ui";

type Row = { kind: "day"; key: string; iso: string; pinned?: boolean } | { kind: "memo"; key: string; memo: Memo };

type Props = {
  filter: string;
  state?: State;
  orderBy?: string;
  showCreator?: boolean;
  /** Group by day under a date heading. Off for search results. */
  groupByDay?: boolean;
  header?: ReactElement | null;
  empty?: ReactElement;
  bottomInset?: number;
};

export default function MemoStream({
  filter,
  state = "NORMAL",
  orderBy,
  showCreator,
  groupByDay = true,
  header,
  empty,
  bottomInset = 0,
}: Props) {
  const c = useTheme();
  const q = useInfiniteQuery({
    queryKey: [MEMOS, "list", filter, state, orderBy],
    queryFn: ({ pageParam }) => api.listMemos({ filter, state, orderBy, pageToken: pageParam, pageSize: 20 }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextPageToken || undefined,
  });

  const rows = useMemo<Row[]>(() => {
    const memos = q.data?.pages.flatMap((p) => p.memos ?? []) ?? [];
    if (!groupByDay) return memos.map((m) => ({ kind: "memo", key: m.name, memo: m }));
    const out: Row[] = [];
    let last = "";
    for (const m of memos) {
      const k = m.pinned && state === "NORMAL" && orderBy?.startsWith("pinned") ? "pinned" : dayKey(m.createTime);
      if (k !== last) {
        out.push({ kind: "day", key: `day-${k}`, iso: m.createTime, pinned: k === "pinned" });
        last = k;
      }
      out.push({ kind: "memo", key: m.name, memo: m });
    }
    return out;
  }, [q.data, groupByDay, state, orderBy]);

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      ListHeaderComponent={header ?? undefined}
      contentContainerStyle={{ paddingBottom: bottomInset + space.xxl }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={() => void q.refetch()}
          tintColor={c.ink}
          colors={[c.ink]}
          progressBackgroundColor={c.surface}
        />
      }
      onEndReachedThreshold={0.6}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      renderItem={({ item, index }) =>
        item.kind === "day" ? (
          <DayHeading iso={item.iso} pinned={item.pinned} first={index === 0} />
        ) : (
          <View
            style={[
              styles.memo,
              { borderTopColor: rows[index - 1]?.kind === "memo" ? c.rule : "transparent" },
            ]}
          >
            <MemoItem memo={item.memo} showCreator={showCreator} />
          </View>
        )
      }
      ListEmptyComponent={
        q.isLoading ? (
          <ActivityIndicator color={c.ink} style={{ marginTop: space.xxl }} />
        ) : q.error ? (
          <View style={{ padding: space.lg }}>
            <ErrorNote error={q.error} onRetry={() => q.refetch()} />
          </View>
        ) : (
          (empty ?? undefined)
        )
      }
      ListFooterComponent={
        q.isFetchingNextPage ? <ActivityIndicator color={c.ink} style={{ margin: space.lg }} /> : undefined
      }
    />
  );
}

/** The day heading: a large serif day number beside the spelled-out date. */
function DayHeading({ iso, pinned, first }: { iso: string; pinned?: boolean; first: boolean }) {
  const c = useTheme();
  const d = new Date(iso);
  return (
    <View
      accessibilityRole="header"
      style={[styles.day, { marginTop: first ? space.sm : space.xl, borderBottomColor: c.ink }]}
    >
      {pinned ? (
        <T variant="title">Pinned</T>
      ) : (
        <>
          <T
            style={{ fontFamily: fonts.bodyBold, fontSize: type.display, lineHeight: type.display * 1.05, color: c.ink }}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {String(d.getDate()).padStart(2, "0")}
          </T>
          <View style={{ paddingBottom: 4 }}>
            <T variant="uiBold">{dayLabel(iso)}</T>
            {dayLabel(iso).length < 10 && (
              <T variant="caption" muted>
                {d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </T>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  day: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.md,
    marginHorizontal: space.lg,
    paddingBottom: space.sm,
    borderBottomWidth: 2,
  },
  memo: {
    marginHorizontal: space.lg,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
