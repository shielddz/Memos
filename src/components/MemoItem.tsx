import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import {
  Archive,
  ArchiveRestore,
  Copy,
  Globe,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  SmilePlus,
  Trash2,
  Users,
  UsersRound,
} from "lucide-react-native";
import { memo as reactMemo, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { api, getSession, Memo, memoId, Visibility } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { relativeTime, timeLabel } from "@/lib/format";
import { displayName, useMemoMutations, useUser } from "@/lib/memos";
import { toggleTask } from "@/lib/tasks";
import { fonts, space, TOUCH, useTheme } from "@/lib/theme";
import { AttachmentGrid } from "./Attachments";
import Markdown from "./Markdown";
import { Avatar, IconButton, Sheet, SheetItem, T } from "./ui";

export const VISIBILITY: Record<Visibility, { label: string; icon: typeof Lock; hint: string }> = {
  PRIVATE: { label: "Private", icon: Lock, hint: "Only you" },
  PROTECTED: { label: "Workspace", icon: Users, hint: "Anyone signed in to this server" },
  PUBLIC: { label: "Public", icon: Globe, hint: "Anyone, including visitors" },
  SPACE: { label: "Space", icon: UsersRound, hint: "Members of the space" },
};

const QUICK_REACTIONS = ["👍", "❤️", "😄", "🎉", "🚀", "👀", "🙏", "🔥", "✅", "🤔", "😢", "💡", "📌", "⭐", "👏", "😮"];

type Props = {
  memo: Memo;
  /** Show the author line (Explore, spaces, comments). */
  showCreator?: boolean;
  /** In the detail screen the body is not a link. */
  detail?: boolean;
  dense?: boolean;
};

function MemoItem({ memo, showCreator, detail, dense }: Props) {
  const c = useTheme();
  const me = useMe();
  const { update, react } = useMemoMutations();
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const creator = useUser(showCreator ? memo.creator : undefined).data;
  const mine = memo.creator === me.name;
  const canEdit = mine || me.role === "ADMIN";
  const Vis = VISIBILITY[memo.visibility]?.icon ?? Lock;

  const open = () => router.push({ pathname: "/memo/[id]", params: { id: memoId(memo.name) } });
  const onTag = (tag: string) => router.push({ pathname: "/search", params: { tag } });
  const onToggleTask = canEdit
    ? (i: number) => {
        void Haptics.selectionAsync();
        update.mutate({ memo: { ...memo, content: toggleTask(memo.content, i) }, paths: ["content"] });
      }
    : undefined;

  const reactionGroups = Object.entries(
    (memo.reactions ?? []).reduce<Record<string, { count: number; mine: boolean }>>((acc, r) => {
      const g = (acc[r.reactionType] ??= { count: 0, mine: false });
      g.count++;
      if (r.creator === me.name) g.mine = true;
      return acc;
    }, {}),
  );

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.meta}>
        {showCreator && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${displayName(creator, memo.creator)}`}
            style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 }}
          >
            <Avatar user={creator} size={24} />
            <T variant="uiBold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {displayName(creator, memo.creator.replace("users/", ""))}
            </T>
          </Pressable>
        )}
        <T variant="small" muted>
          {detail || showCreator ? relativeTime(memo.createTime) : timeLabel(memo.createTime)}
        </T>
        <Vis size={14} color={c.inkMuted} accessibilityLabel={VISIBILITY[memo.visibility]?.label} />
        {memo.pinned && <Pin size={14} color={c.inkMuted} fill={c.highlighter} accessibilityLabel="Pinned" />}
        <View style={{ flex: 1 }} />
        <IconButton icon={MoreHorizontal} label="Memo actions" onPress={() => setMenu(true)} color={c.inkMuted} />
      </View>

      <Pressable
        onPress={detail ? undefined : open}
        disabled={detail}
        accessibilityRole={detail ? undefined : "link"}
        accessibilityHint={detail ? undefined : "Opens the memo with its comments"}
        style={{ gap: space.md }}
      >
        <Markdown content={memo.content} onToggleTask={onToggleTask} onTagPress={onTag} dense={dense} />
      </Pressable>

      {!!memo.attachments?.length && <AttachmentGrid attachments={memo.attachments} />}

      {memo.location && (memo.location.latitude || memo.location.placeholder) ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            const { latitude: la = 0, longitude: lo = 0, placeholder } = memo.location!;
            const label = encodeURIComponent(placeholder || "Memo");
            void Linking.openURL(
              Platform.OS === "android" ? `geo:${la},${lo}?q=${la},${lo}(${label})` : `https://maps.google.com/?q=${la},${lo}`,
            );
          }}
          style={styles.inlineRow}
        >
          <MapPin size={16} color={c.inkMuted} />
          <T variant="small" muted>
            {memo.location.placeholder || `${memo.location.latitude?.toFixed(4)}, ${memo.location.longitude?.toFixed(4)}`}
          </T>
        </Pressable>
      ) : null}

      {memo.relations
        ?.filter((r) => r.memo.name === memo.name)
        .map((r) => (
          <Pressable
            key={r.relatedMemo.name}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: "/memo/[id]", params: { id: memoId(r.relatedMemo.name) } })}
            style={[styles.inlineRow, { borderLeftWidth: 3, borderLeftColor: c.highlighter, paddingLeft: space.sm }]}
          >
            <Link2 size={16} color={c.inkMuted} />
            <T variant="small" muted numberOfLines={1} style={{ flex: 1 }}>
              {r.relatedMemo.snippet || `Linked memo ${memoId(r.relatedMemo.name).slice(0, 8)}`}
            </T>
          </Pressable>
        ))}

      {(reactionGroups.length > 0 || !!memo.commentCount || !dense) && (
        <View style={styles.footer}>
          {reactionGroups.map(([emoji, g]) => (
            <Pressable
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={`${emoji} ${g.count}${g.mine ? ", you reacted" : ""}`}
              accessibilityState={{ selected: g.mine }}
              onPress={() => react.mutate({ memo, emoji, me: me.name })}
              style={[
                styles.reaction,
                { borderColor: g.mine ? c.ink : c.rule, backgroundColor: g.mine ? c.sunken : "transparent" },
              ]}
            >
              <T variant="small">{emoji}</T>
              <T variant="small" style={{ fontFamily: fonts.uiBold }}>
                {g.count}
              </T>
            </Pressable>
          ))}
          <IconButton icon={SmilePlus} label="Add reaction" color={c.inkMuted} size={20} onPress={() => setPicker(true)} />
          {!memo.parent && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${memo.commentCount ?? 0} comments`}
              onPress={open}
              style={[styles.inlineRow, { minHeight: TOUCH, paddingHorizontal: space.sm }]}
            >
              <MessageCircle size={20} color={c.inkMuted} />
              {!!memo.commentCount && <T variant="small" muted>{memo.commentCount}</T>}
            </Pressable>
          )}
        </View>
      )}

      <MemoMenu memo={memo} visible={menu} onClose={() => setMenu(false)} canEdit={canEdit} />

      <Sheet visible={picker} onClose={() => setPicker(false)} title="React">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
          {QUICK_REACTIONS.map((e) => (
            <Pressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={`React with ${e}`}
              onPress={() => {
                setPicker(false);
                react.mutate({ memo, emoji: e, me: me.name });
              }}
              style={({ pressed }) => [styles.emoji, { backgroundColor: pressed ? c.sunken : "transparent" }]}
            >
              <T style={{ fontSize: 26, lineHeight: 34 }}>{e}</T>
            </Pressable>
          ))}
        </View>
        <CustomEmoji
          onPick={(e) => {
            setPicker(false);
            react.mutate({ memo, emoji: e, me: me.name });
          }}
        />
      </Sheet>
    </View>
  );
}

export default reactMemo(MemoItem);

function CustomEmoji({ onPick }: { onPick: (e: string) => void }) {
  const c = useTheme();
  const [value, setValue] = useState("");
  return (
    <View style={{ marginTop: space.md, gap: space.xs }}>
      <T variant="small" muted>
        Or type any emoji
      </T>
      <TextInput
        value={value}
        onChangeText={setValue}
        accessibilityLabel="Custom emoji"
        placeholder="🙂"
        placeholderTextColor={c.inkMuted}
        returnKeyType="done"
        onSubmitEditing={() => value.trim() && onPick(value.trim())}
        style={{
          minHeight: TOUCH,
          borderWidth: 1.5,
          borderColor: c.border,
          borderRadius: 10,
          paddingHorizontal: space.md,
          color: c.ink,
          fontSize: 22,
        }}
      />
    </View>
  );
}

export function MemoMenu({
  memo,
  visible,
  onClose,
  canEdit,
  onDeleted,
}: {
  memo: Memo;
  visible: boolean;
  onClose: () => void;
  canEdit: boolean;
  onDeleted?: () => void;
}) {
  const { update, remove } = useMemoMutations();
  const archived = memo.state === "ARCHIVED";
  const run = (fn: () => void | Promise<void>) => () => {
    onClose();
    void Promise.resolve(fn()).catch((e) => notify("That didn't work", e.message));
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      {canEdit && !archived && (
        <SheetItem
          icon={Pencil}
          label="Edit"
          onPress={run(() => router.push({ pathname: "/compose", params: { edit: memoId(memo.name) } }))}
        />
      )}
      {canEdit && !archived && !memo.parent && (
        <SheetItem
          icon={memo.pinned ? PinOff : Pin}
          label={memo.pinned ? "Unpin" : "Pin to top"}
          onPress={run(() => update.mutateAsync({ memo: { name: memo.name, pinned: !memo.pinned }, paths: ["pinned"] }).then(() => undefined))}
        />
      )}
      <SheetItem
        icon={Copy}
        label="Copy text"
        onPress={run(async () => {
          await Clipboard.setStringAsync(memo.content);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        })}
      />
      {canEdit && (
        <SheetItem
          icon={Link2}
          label="Copy share link"
          onPress={run(async () => {
            const shares = await api.listShares(memo.name);
            const share = shares.find((s) => !s.expireTime || new Date(s.expireTime) > new Date()) ?? (await api.createShare(memo.name));
            const token = share.name.split("/").pop();
            const url = `${getSession().baseUrl}/memos/shares/${token}`;
            await Clipboard.setStringAsync(url);
            notify("Share link copied", `Anyone with this link can read the memo:\n${url}`);
          })}
        />
      )}
      {canEdit && (
        <SheetItem
          icon={archived ? ArchiveRestore : Archive}
          label={archived ? "Restore" : "Archive"}
          onPress={run(() =>
            update
              .mutateAsync({ memo: { name: memo.name, state: archived ? "NORMAL" : "ARCHIVED" }, paths: ["state"] })
              .then(() => undefined),
          )}
        />
      )}
      {canEdit && (
        <SheetItem
          icon={Trash2}
          label="Delete"
          danger
          onPress={run(async () => {
            const ok = await confirm(
              "Delete this memo?",
              "The memo and its comments are removed for good. Archive it instead if you might need it later.",
              "Delete",
            );
            if (!ok) return;
            await remove.mutateAsync(memo);
            onDeleted?.();
          })}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: TOUCH, marginBottom: -space.sm },
  inlineRow: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32 },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.xs, marginLeft: -space.xs },
  reaction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: space.sm,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  emoji: { width: 56, height: 56, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
