import { Image } from "expo-image";
import { FileText, Film, Share2, X } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Attachment, attachmentUrl, authHeaders } from "@/lib/api";
import { notify } from "@/lib/confirm";
import { isImage, isVideo, openAttachment } from "@/lib/files";
import { formatBytes } from "@/lib/format";
import { space, TOUCH, useTheme } from "@/lib/theme";
import { IconButton, T } from "./ui";

export function AttachmentGrid({
  attachments,
  onRemove,
}: {
  attachments: Attachment[];
  onRemove?: (a: Attachment) => void;
}) {
  const c = useTheme();
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const images = attachments.filter(isImage);
  const files = attachments.filter((a) => !isImage(a));
  const single = images.length === 1;

  const open = (a: Attachment) => openAttachment(a).catch((e) => notify("Couldn't open the file", e.message));

  return (
    <View style={{ gap: space.sm }}>
      {images.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {images.map((a) => (
            <View key={a.name} style={single ? { width: "100%" } : { width: "32%" }}>
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`Open image ${a.filename}`}
                onPress={() => setViewing(a)}
              >
                <Image
                  source={{ uri: attachmentUrl(a, { thumbnail: true }), headers: authHeaders() }}
                  contentFit="cover"
                  transition={150}
                  style={{
                    width: "100%",
                    aspectRatio: single ? 16 / 10 : 1,
                    borderRadius: single ? 14 : 10,
                    backgroundColor: c.sunken,
                  }}
                />
              </Pressable>
              {onRemove && <RemoveBadge onPress={() => onRemove(a)} name={a.filename} />}
            </View>
          ))}
        </View>
      )}
      {files.map((a) => {
        const Icon = isVideo(a) ? Film : FileText;
        return (
          <View key={a.name} style={[styles.file, { borderColor: c.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${a.filename}`}
              onPress={() => open(a)}
              style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH }}
            >
              <Icon size={20} color={c.inkMuted} />
              <View style={{ flex: 1 }}>
                <T numberOfLines={1}>{a.filename}</T>
                <T variant="caption" muted>
                  {formatBytes(a.size)}
                </T>
              </View>
            </Pressable>
            {onRemove && <IconButton icon={X} label={`Remove ${a.filename}`} onPress={() => onRemove(a)} size={18} />}
          </View>
        );
      })}
      <ImageViewer attachment={viewing} onClose={() => setViewing(null)} onShare={open} />
    </View>
  );
}

function RemoveBadge({ onPress, name }: { onPress: () => void; name: string }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Remove ${name}`}
      onPress={onPress}
      hitSlop={8}
      style={{
        position: "absolute",
        top: 4,
        right: 4,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: c.ink,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <X size={16} color={c.onInk} />
    </Pressable>
  );
}

function ImageViewer({
  attachment,
  onClose,
  onShare,
}: {
  attachment: Attachment | null;
  onClose: () => void;
  onShare: (a: Attachment) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!attachment} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#05060D" }}>
        {attachment && (
          <Image
            source={{ uri: attachmentUrl(attachment), headers: authHeaders() }}
            contentFit="contain"
            style={{ flex: 1 }}
            accessibilityLabel={attachment.filename}
          />
        )}
        <View style={[styles.viewerBar, { top: insets.top + space.sm }]}>
          <IconButton icon={X} label="Close image" color="#FFFFFF" onPress={onClose} />
          {attachment && (
            <IconButton icon={Share2} label="Share or open image" color="#FFFFFF" onPress={() => onShare(attachment)} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  file: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingLeft: space.md,
  },
  viewerBar: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
