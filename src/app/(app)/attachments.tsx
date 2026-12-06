import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FileText, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Chip, Empty, ErrorNote, IconButton, Loading, Screen, T } from "@/components/ui";
import { api, Attachment, attachmentUrl, authHeaders, memoId } from "@/lib/api";
import { confirm, notify } from "@/lib/confirm";
import { isImage, openAttachment } from "@/lib/files";
import { formatBytes, relativeTime } from "@/lib/format";
import { space, useTheme } from "@/lib/theme";

export default function Attachments() {
  const c = useTheme();
  const qc = useQueryClient();
  const [kind, setKind] = useState<"all" | "media" | "files" | "unused">("all");
  const q = useInfiniteQuery({
    queryKey: ["attachments"],
    queryFn: ({ pageParam }) => api.listAttachments(pageParam),
    initialPageParam: "",
    getNextPageParam: (l) => l.nextPageToken || undefined,
  });
  const all = q.data?.pages.flatMap((p) => p.attachments ?? []) ?? [];
  const items = all.filter((a) =>
    kind === "media" ? isImage(a) || a.type.startsWith("video/") : kind === "files" ? !isImage(a) : kind === "unused" ? !a.memo : true,
  );

  const remove = async (a: Attachment) => {
    const ok = await confirm(
      "Delete this file?",
      a.memo ? `${a.filename} is removed from its memo and deleted for good.` : `${a.filename} is deleted for good.`,
      "Delete",
    );
    if (!ok) return;
    try {
      await api.deleteAttachment(a.name);
      await qc.invalidateQueries({ queryKey: ["attachments"] });
    } catch (e: any) {
      notify("Couldn't delete the file", e.message);
    }
  };

  return (
    <Screen title="Attachments" scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(a) => a.name}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl }}
        onEndReached={() => q.hasNextPage && q.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ flexDirection: "row", gap: space.sm, paddingBottom: space.md, flexWrap: "wrap" }}>
            <Chip label="All" selected={kind === "all"} onPress={() => setKind("all")} />
            <Chip label="Photos and videos" selected={kind === "media"} onPress={() => setKind("media")} />
            <Chip label="Files" selected={kind === "files"} onPress={() => setKind("files")} />
            <Chip label="Not in a memo" selected={kind === "unused"} onPress={() => setKind("unused")} />
          </View>
        }
        ListEmptyComponent={
          q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} onRetry={() => q.refetch()} /> : <Empty title="No files here" body="Photos and files you attach to memos are collected here." />
        }
        renderItem={({ item: a }) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, borderBottomWidth: 0.5, borderBottomColor: c.rule }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${a.filename}`}
              onPress={() => openAttachment(a).catch((e) => notify("Couldn't open the file", e.message))}
              style={{ flexDirection: "row", alignItems: "center", gap: space.md, flex: 1 }}
            >
              {isImage(a) ? (
                <Image source={{ uri: attachmentUrl(a, { thumbnail: true }), headers: authHeaders() }} style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: c.sunken }} contentFit="cover" />
              ) : (
                <View style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: c.sunken, alignItems: "center", justifyContent: "center" }}>
                  <FileText size={22} color={c.inkMuted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <T numberOfLines={1}>{a.filename}</T>
                <T variant="caption" muted>
                  {formatBytes(a.size)}   {a.createTime ? relativeTime(a.createTime) : ""}
                </T>
                {a.memo ? (
                  <T
                    variant="caption"
                    color={c.link}
                    accessibilityRole="link"
                    onPress={() => router.push({ pathname: "/memo/[id]", params: { id: memoId(a.memo!) } })}
                  >
                    Open memo
                  </T>
                ) : (
                  <T variant="caption" muted>
                    Not attached to a memo
                  </T>
                )}
              </View>
            </Pressable>
            <IconButton icon={Trash2} label={`Delete ${a.filename}`} color={c.inkMuted} size={20} onPress={() => remove(a)} />
          </View>
        )}
      />
    </Screen>
  );
}
