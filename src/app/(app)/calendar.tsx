import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import MemoStream from "@/components/MemoStream";
import { Empty, IconButton, Screen, T } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { celString, dayKey } from "@/lib/format";
import { MEMOS } from "@/lib/query";
import { fonts, space, useTheme } from "@/lib/theme";

const parseDay = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export default function Calendar() {
  const c = useTheme();
  const me = useMe();
  const params = useLocalSearchParams<{ day?: string }>();
  const [day, setDay] = useState(params.day ?? dayKey(new Date().toISOString()));
  const [month, setMonth] = useState(() => {
    const d = parseDay(params.day ?? dayKey(new Date().toISOString()));
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const stats = useQuery({
    queryKey: ["stats", MEMOS, me.name],
    queryFn: () => api.userStats(me.name, `creator == ${celString(me.name)} && parent == null`),
  });
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of stats.data?.memoCreatedTimestamps ?? []) m.set(dayKey(t), (m.get(dayKey(t)) ?? 0) + 1);
    return m;
  }, [stats.data]);

  const start = parseDay(day);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  const filter = `creator == ${celString(me.name)} && parent == null && created_ts >= timestamp(${Math.floor(start.getTime() / 1000)}) && created_ts < timestamp(${Math.floor(end.getTime() / 1000)})`;

  // Monday-first grid for the visible month.
  const first = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const todayKey = dayKey(new Date().toISOString());
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  const header = (
    <View style={{ paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <IconButton icon={ChevronLeft} label="Previous month" onPress={() => shift(-1)} />
        <T variant="uiBold" style={{ flex: 1, textAlign: "center" }} accessibilityRole="header">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </T>
        <IconButton icon={ChevronRight} label="Next month" onPress={() => shift(1)} />
      </View>
      <View style={{ flexDirection: "row" }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <T key={d} variant="caption" muted style={{ flex: 1, textAlign: "center" }}>
            {d}
          </T>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {cells.map((n, i) => {
          if (!n) return <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
          const k = dayKey(new Date(month.getFullYear(), month.getMonth(), n).toISOString());
          const count = counts.get(k) ?? 0;
          const selected = k === day;
          return (
            <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${n}, ${count} memo${count === 1 ? "" : "s"}`}
                onPress={() => setDay(k)}
                style={{
                  flex: 1,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: selected ? c.highlighter : "transparent",
                  borderWidth: k === todayKey && !selected ? 1.5 : 0,
                  borderColor: c.border,
                }}
              >
                <T
                  style={{ fontFamily: count ? fonts.uiBold : fonts.ui }}
                  color={selected ? c.onHighlighter : count ? c.ink : c.inkMuted}
                >
                  {n}
                </T>
                <View style={{ flexDirection: "row", gap: 2, height: 5 }}>
                  {Array.from({ length: Math.min(count, 3) }, (_, j) => (
                    <View key={j} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: selected ? c.onHighlighter : c.ink }} />
                  ))}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );

  return (
    <Screen title="Calendar" scroll={false}>
      <MemoStream
        filter={filter}
        orderBy="create_time desc"
        header={header}
        empty={<Empty title="No memos this day" body="Pick a day with dots to see what you wrote." />}
      />
    </Screen>
  );
}
