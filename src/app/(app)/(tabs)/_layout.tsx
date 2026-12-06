import { useQuery } from "@tanstack/react-query";
import { Tabs } from "expo-router";
import { Bell, CircleUserRound, Compass, NotebookPen } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { fonts, useTheme } from "@/lib/theme";

export default function TabsLayout() {
  const c = useTheme();
  const me = useMe();
  const insets = useSafeAreaInsets();
  const inbox = useQuery({
    queryKey: ["inbox", me.name],
    queryFn: () => api.listNotifications(me.name),
    refetchInterval: 60_000,
  });
  const unread = inbox.data?.filter((n) => n.status === "UNREAD").length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.ink,
        tabBarInactiveTintColor: c.inkMuted,
        tabBarLabelStyle: { fontFamily: fonts.uiBold, fontSize: 12 },
        tabBarStyle: {
          backgroundColor: c.paper,
          borderTopColor: c.rule,
          height: 64 + insets.bottom,
          paddingTop: 6,
        },
        tabBarActiveBackgroundColor: "transparent",
        sceneStyle: { backgroundColor: c.paper },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Memos", tabBarIcon: ({ color, focused }) => <NotebookPen color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} /> }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: "Explore", tabBarIcon: ({ color, focused }) => <Compass color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} /> }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarBadge: unread || undefined,
          tabBarBadgeStyle: { backgroundColor: c.highlighter, color: c.onHighlighter, fontFamily: fonts.uiBold },
          tabBarIcon: ({ color, focused }) => <Bell color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />,
        }}
      />
      <Tabs.Screen
        name="you"
        options={{ title: "You", tabBarIcon: ({ color, focused }) => <CircleUserRound color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} /> }}
      />
    </Tabs>
  );
}
