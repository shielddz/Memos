import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Archive, CheckCheck, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Button, Chip, Empty, ErrorNote, IconButton, Loading, T } from "@/components/ui";
import { api, memoId, UserNotification } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { notify } from "@/lib/confirm";
import { relativeTime } from "@/lib/format";
import { displayName } from "@/lib/memos";
import { fonts, space, type, useTheme } from "@/lib/theme";

export default function Inbox() {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const [showArchived, setShowArchived] = useState(false);
  const key = ["inbox", me.name];
  const q = useQuery({ queryKey: key, queryFn: () => api.listNotifications(me.name) });

  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const setStatus = useMutation({
    mutationFn: ({ n, status }: { n: UserNotification; status: UserNotification["status"] }) =>
      api.updateNotification(n.name, status),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (n: UserNotification) => api.deleteNotification(n.name), onSuccess: refresh });

  const items = (q.data ?? [])
    .filter((n) => (showArchived ? n.status === "ARCHIVED" : n.status === "UNREAD"))
    .sort((a, b) => b.createTime.localeCompare(a.createTime));
  const unread = (q.data ?? []).filter((n) => n.status === "UNREAD");

  const markAll = async () => {
    await Promise.all(unread.map((n) => api.updateNotification(n.name, "ARCHIVED")));
    await refresh();
  };

  return (
    <FlatList
      style={{ backgroundColor: c.paper }}
      data={items}
      keyExtractor={(n) => n.name}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: space.xxl }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} colors={[c.ink]} tintColor={c.ink} />}
      ListHeaderComponent={
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T
              accessibilityRole="header"
              style={{ fontFamily: fonts.bodyBold, fontSize: type.display, lineHeight: type.display * 1.2, flex: 1 }}
            >
              Inbox
            </T>
            {!showArchived && unread.length > 0 && (
              <IconButton icon={CheckCheck} label="Archive all" onPress={markAll} />
            )}
          </View>
          <View style={{ flexDirection: "row", gap: space.sm, paddingBottom: space.sm }}>
            <Chip label={`New${unread.length ? ` (${unread.length})` : ""}`} selected={!showArchived} onPress={() => setShowArchived(false)} />
            <Chip label="Archived" selected={showArchived} onPress={() => setShowArchived(true)} />
          </View>
        </View>
      }
      ListEmptyComponent={
        q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <View style={{ padding: space.lg }}>
            <ErrorNote error={q.error} onRetry={() => q.refetch()} />
          </View>
        ) : (
          <Empty
            title={showArchived ? "No archived notifications" : "You're all caught up"}
            body={showArchived ? undefined : "Comments on your memos, mentions and space invitations show up here."}
          />
        )
      }
      renderItem={({ item: n }) => (
        <NotificationRow
          n={n}
          onOpen={(memo) => {
            if (n.status === "UNREAD") setStatus.mutate({ n, status: "ARCHIVED" });
            router.push({ pathname: "/memo/[id]", params: { id: memoId(memo) } });
          }}
          onArchive={() => setStatus.mutate({ n, status: n.status === "UNREAD" ? "ARCHIVED" : "UNREAD" })}
          onDelete={() => remove.mutate(n)}
          onAnswered={refresh}
        />
      )}
    />
  );
}

function NotificationRow({
  n,
  onOpen,
  onArchive,
  onDelete,
  onAnswered,
}: {
  n: UserNotification;
  onOpen: (memo: string) => void;
  onArchive: () => void;
  onDelete: () => void;
  onAnswered: () => void;
}) {
  const c = useTheme();
  const qc = useQueryClient();
  const who = displayName(n.senderUser, "Someone");
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  let title = "";
  let snippet = "";
  let target: string | undefined;
  if (n.type === "MEMO_COMMENT" && n.memoComment) {
    title = `${who} commented on your memo`;
    snippet = n.memoComment.memoSnippet ?? "";
    target = n.memoComment.relatedMemo;
  } else if (n.type === "MEMO_MENTION" && n.memoMention) {
    title = `${who} mentioned you`;
    snippet = n.memoMention.memoSnippet ?? "";
    target = n.memoMention.relatedMemo || n.memoMention.memo;
  } else if (n.type === "SPACE_INVITATION" && n.spaceInvitation) {
    title = `${who} invited you to ${n.spaceInvitation.space?.title ?? "a space"}`;
    snippet = n.spaceInvitation.space?.description ?? "";
  }

  const answer = async (accept: boolean) => {
    const inv = n.spaceInvitation!.spaceInvitation;
    setBusy(accept ? "accept" : "decline");
    try {
      if (accept) await api.acceptInvitation(inv);
      else await api.declineInvitation(inv);
      await api.updateNotification(n.name, "ARCHIVED");
      await qc.invalidateQueries({ queryKey: ["spaces"] });
      onAnswered();
    } catch (e: any) {
      notify(accept ? "Couldn't join the space" : "Couldn't decline", e.message);
    } finally {
      setBusy(null);
    }
  };

  const invitationOpen = n.type === "SPACE_INVITATION" && (!n.spaceInvitation?.state || n.spaceInvitation.state === "PENDING");

  return (
    <View style={[styles.row, { borderBottomColor: c.rule }]}>
      <Avatar user={n.senderUser} size={36} />
      <View style={{ flex: 1, gap: space.xs }}>
        <Pressable
          accessibilityRole={target ? "link" : undefined}
          disabled={!target}
          onPress={() => target && onOpen(target)}
          style={{ gap: 2 }}
        >
          <T variant="uiBold">{title}</T>
          {snippet ? (
            <T variant="body" muted numberOfLines={3} style={{ fontSize: type.small + 1 }}>
              {snippet}
            </T>
          ) : null}
          <T variant="caption" muted>
            {relativeTime(n.createTime)}
          </T>
        </Pressable>
        {invitationOpen && n.status === "UNREAD" && (
          <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.xs }}>
            <Button label="Join" compact loading={busy === "accept"} onPress={() => answer(true)} />
            <Button label="Decline" kind="secondary" compact loading={busy === "decline"} onPress={() => answer(false)} />
          </View>
        )}
      </View>
      <View>
        <IconButton
          icon={Archive}
          label={n.status === "UNREAD" ? "Archive" : "Move back to new"}
          color={c.inkMuted}
          size={20}
          onPress={onArchive}
        />
        {n.status === "ARCHIVED" && <IconButton icon={Trash2} label="Delete notification" color={c.inkMuted} size={20} onPress={onDelete} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
