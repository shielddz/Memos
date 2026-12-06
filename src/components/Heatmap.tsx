import { useMemo, useState } from "react";
import { LayoutChangeEvent, Pressable, View } from "react-native";
import { dayKey } from "@/lib/format";
import { space, useTheme } from "@/lib/theme";
import { T } from "./ui";

/**
 * Activity over the last weeks, one square per day, darker ink for busier days.
 * Each square is a button that opens that day.
 */
export default function Heatmap({
  timestamps,
  weeks = 17,
  onDay,
}: {
  timestamps: string[];
  weeks?: number;
  onDay?: (key: string) => void;
}) {
  const c = useTheme();
  const [width, setWidth] = useState(0);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of timestamps) m.set(dayKey(t), (m.get(dayKey(t)) ?? 0) + 1);
    return m;
  }, [timestamps]);

  const today = new Date();
  const end = new Date(today);
  end.setDate(today.getDate() + (6 - today.getDay()));
  const days: Date[] = [];
  for (let i = weeks * 7 - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    days.push(d);
  }
  const gap = 3;
  const cell = width ? Math.floor((width - gap * (weeks - 1)) / weeks) : 0;
  const level = (n: number) => (n === 0 ? 0 : n === 1 ? 0.35 : n <= 3 ? 0.6 : 1);
  const total = timestamps.filter((t) => new Date(t) >= days[0]).length;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm }}>
      {cell > 0 && (
        <View style={{ flexDirection: "row", gap }}>
          {Array.from({ length: weeks }, (_, w) => (
            <View key={w} style={{ gap }}>
              {days.slice(w * 7, w * 7 + 7).map((d) => {
                const key = dayKey(d.toISOString());
                const n = counts.get(key) ?? 0;
                const future = d > today;
                return (
                  <Pressable
                    key={key}
                    disabled={future || !onDay}
                    onPress={() => onDay?.(key)}
                    accessibilityRole="button"
                    accessibilityLabel={`${d.toLocaleDateString(undefined, { month: "long", day: "numeric" })}: ${n} memo${n === 1 ? "" : "s"}`}
                    hitSlop={1}
                    style={{
                      width: cell,
                      height: cell,
                      borderRadius: 3,
                      backgroundColor: future ? "transparent" : n ? c.ink : c.sunken,
                      opacity: future ? 1 : n ? level(n) : 1,
                      borderWidth: dayKey(today.toISOString()) === key ? 1.5 : 0,
                      borderColor: c.highlighter,
                    }}
                  />
                );
              })}
            </View>
          ))}
        </View>
      )}
      <T variant="caption" muted>
        {total} memo{total === 1 ? "" : "s"} in the last {weeks} weeks
      </T>
    </View>
  );
}
