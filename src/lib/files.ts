import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { api, Attachment, attachmentUrl, authHeaders } from "./api";

type Picked = { uri: string; name: string; mimeType: string; base64?: string | null };

async function readBase64(p: Picked): Promise<string> {
  if (p.base64) return p.base64;
  if (Platform.OS === "web") {
    const blob = await (await fetch(p.uri)).blob();
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }
  return new File(p.uri).base64();
}

async function upload(p: Picked): Promise<Attachment> {
  const content = await readBase64(p);
  return api.createAttachment({ filename: p.name, type: p.mimeType || "application/octet-stream", content });
}

export async function pickPhotos(): Promise<Attachment[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    quality: 0.85,
    base64: false,
  });
  if (res.canceled) return [];
  return Promise.all(
    res.assets.map((a, i) =>
      upload({
        uri: a.uri,
        name: a.fileName ?? `photo-${Date.now()}-${i}.${a.mimeType?.split("/")[1] ?? "jpg"}`,
        mimeType: a.mimeType ?? "image/jpeg",
      }),
    ),
  );
}

export async function takePhoto(): Promise<Attachment[]> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error("Camera access is off. Turn it on in Android settings to take photos.");
  const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
  if (res.canceled) return [];
  const a = res.assets[0];
  return [await upload({ uri: a.uri, name: a.fileName ?? `photo-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" })];
}

export async function pickFiles(): Promise<Attachment[]> {
  const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  if (res.canceled) return [];
  return Promise.all(
    res.assets.map((a) => upload({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? "application/octet-stream" })),
  );
}

/** Downloads an attachment with the session token, then hands it to Android's "open with". */
export async function openAttachment(a: Attachment) {
  const url = attachmentUrl(a);
  if (Platform.OS === "web") {
    const res = await fetch(url, { headers: authHeaders() });
    const blobUrl = URL.createObjectURL(await res.blob());
    window.open(blobUrl, "_blank");
    return;
  }
  const dir = new Directory(Paths.cache, "attachments");
  if (!dir.exists) dir.create({ intermediates: true });
  const target = new File(dir, `${a.name.split("/").pop()}-${a.filename}`);
  if (!target.exists) await File.downloadFileAsync(url, target, { headers: authHeaders(), idempotent: true });
  await Sharing.shareAsync(target.uri, { mimeType: a.type, dialogTitle: a.filename });
}

export const isImage = (a: Attachment) => a.type.startsWith("image/");
export const isVideo = (a: Attachment) => a.type.startsWith("video/");
