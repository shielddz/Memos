import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { CornerUpLeft, SendHorizontal } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MemoItem from "@/components/MemoItem";
import { ErrorNote, IconButton, Loading, Screen, T } from "@/components/ui";
import { api, memoId, Visibility } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { notify } from "@/lib/confirm";
import { MEMOS } from "@/lib/query";
import { fonts, space, TOUCH, type, useTheme } from "@/lib/theme";

export default function MemoDetail() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const name = `memos/${id}`;
  const insets = useSafeAreaInsets();
  const memo = useQuery({ queryKey: [MEMOS, "detail", name], queryFn: () => api.getMemo(name) });
  const comments = useQuery({ queryKey: [MEMOS, "comments", name], queryFn: () => api.listComments(name) });
  const parent = useQuery({
    queryKey: [MEMOS, "detail", memo.data?.parent],
    queryFn: () => api.getMemo(memo.data!.parent!),
    enabled: !!memo.data?.parent,
  });

  return (
    <Screen title={memo.data?.property?.title || (memo.data?.parent ? "Comment" : "Memo")} scroll={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.lg }}
        >
          {memo.isLoading && <Loading />}
          {memo.error ? <ErrorNote error={memo.error} onRetry={() => memo.refetch()} /> : null}
          {memo.data?.parent && (
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push({ pathname: "/memo/[id]", params: { id: memoId(memo.data!.parent!) } })}
              style={[styles.parent, { borderLeftColor: c.border }]}
            >
              <CornerUpLeft size={16} color={c.inkMuted} />
              <T variant="small" muted numberOfLines={2} style={{ flex: 1 }}>
                In reply to: {parent.data?.snippet ?? "a memo"}
              </T>
            </Pressable>
          )}
          {memo.data && <MemoItem memo={memo.data} detail showCreator />}

          {memo.data && !memo.data.parent && (
            <View style={{ gap: space.md }}>
              <View style={[styles.commentsHead, { borderBottomColor: c.ink }]}>
                <T variant="uiBold" accessibilityRole="header">
                  {comments.data?.length ? `${comments.data.length} comment${comments.data.length === 1 ? "" : "s"}` : "Comments"}
                </T>
              </View>
              {comments.isLoading && <Loading />}
              {comments.data?.length === 0 && (
                <T variant="body" muted>
                  No comments yet. Start the conversation below.
                </T>
              )}
              {comments.data?.map((cm, i) => (
                <View
                  key={cm.name}
                  style={{ borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: c.rule, paddingTop: i ? space.sm : 0 }}
                >
                  <MemoItem memo={cm} showCreator dense />
                </View>
              ))}
            </View>
          )}
        </ScrollView>
        {memo.data && !memo.data.parent && memo.data.state === "NORMAL" && (
          <CommentBox parent={memo.data.name} visibility={memo.data.visibility} space={memo.data.space} bottom={insets.bottom} />
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function CommentBox({
  parent,
  visibility,
  space: memoSpace,
  bottom,
}: {
  parent: string;
  visibility: string;
  space?: string;
  bottom: number;
}) {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const send = useMutation({
    mutationFn: () =>
      api.createMemo({
        content: text.trim(),
        parent,
        // Comments inherit who can read them from the memo they reply to, like the web app.
        visibility: (visibility === "SPACE" && !memoSpace ? "PRIVATE" : visibility) as Visibility,
        ...(memoSpace ? { space: memoSpace } : {}),
      }),
    onSuccess: () => {
      setText("");
      void qc.invalidateQueries({ queryKey: [MEMOS] });
    },
    onError: (e: Error) => notify("Couldn't post the comment", e.message),
  });
  return (
    <View style={[styles.commentBox, { borderTopColor: c.rule, backgroundColor: c.paper, paddingBottom: bottom + space.sm }]}>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        placeholder={`Comment as ${me.displayName || me.username}`}
        placeholderTextColor={c.inkMuted}
        accessibilityLabel="Write a comment"
        style={[
          styles.commentInput,
          { borderColor: c.border, backgroundColor: c.surface, color: c.ink },
        ]}
      />
      <IconButton
        icon={SendHorizontal}
        label="Post comment"
        disabled={!text.trim() || send.isPending}
        onPress={() => send.mutate()}
        active={!!text.trim()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  parent: { flexDirection: "row", gap: space.sm, alignItems: "center", borderLeftWidth: 3, paddingLeft: space.sm, minHeight: TOUCH },
  commentsHead: { borderBottomWidth: 2, paddingBottom: space.xs, marginTop: space.md },
  commentBox: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  commentInput: {
    flex: 1,
    minHeight: TOUCH,
    maxHeight: 140,
    borderWidth: 1.5,
    borderRadius: 22,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: fonts.body,
    fontSize: type.body,
  },
});
