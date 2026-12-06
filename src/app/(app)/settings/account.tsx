import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Avatar, Button, Field, Screen, Section, T } from "@/components/ui";
import { api, User } from "@/lib/api";
import { useAuth, useMe } from "@/lib/auth";
import { notify } from "@/lib/confirm";
import { space } from "@/lib/theme";

export default function Account() {
  const me = useMe();
  const { setUser } = useAuth();
  const [form, setForm] = useState({
    displayName: me.displayName ?? "",
    email: me.email ?? "",
    description: me.description ?? "",
  });
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [saving, setSaving] = useState<"profile" | "password" | "avatar" | null>(null);

  const saveProfile = async () => {
    setSaving("profile");
    try {
      const u = await api.updateUser({ name: me.name, ...form }, ["displayName", "email", "description"]);
      setUser(u);
      notify("Profile saved");
    } catch (e: any) {
      notify("Couldn't save your profile", e.message);
    } finally {
      setSaving(null);
    }
  };

  const changeAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
    if (res.canceled || !res.assets[0].base64) return;
    setSaving("avatar");
    try {
      const a = res.assets[0];
      const u = await api.updateUser({ name: me.name, avatarUrl: `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}` }, ["avatarUrl"]);
      setUser(u);
    } catch (e: any) {
      notify("Couldn't change your photo", e.message);
    } finally {
      setSaving(null);
    }
  };

  const savePassword = async () => {
    if (password !== password2) return notify("Passwords don't match", "Type the same new password in both fields.");
    setSaving("password");
    try {
      await api.updateUser({ name: me.name, password } as Partial<User> & { name: string }, ["password"]);
      setPassword("");
      setPassword2("");
      notify("Password changed", "Other browsers signed in to your account need to sign in again. This phone stays signed in.");
    } catch (e: any) {
      notify("Couldn't change your password", e.message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <Screen title="Account">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={changeAvatar}>
          <Avatar user={me} size={72} />
        </Pressable>
        <View style={{ flex: 1, gap: space.xs }}>
          <T variant="uiBold">@{me.username}</T>
          <Button label="Change photo" kind="secondary" compact loading={saving === "avatar"} onPress={changeAvatar} style={{ alignSelf: "flex-start" }} />
        </View>
      </View>

      <Section title="Profile">
        <Field label="Display name" value={form.displayName} onChangeText={(displayName) => setForm({ ...form, displayName })} autoComplete="name" />
        <Field
          label="Email"
          value={form.email}
          onChangeText={(email) => setForm({ ...form, email })}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <Field
          label="Bio"
          value={form.description}
          onChangeText={(description) => setForm({ ...form, description })}
          multiline
          style={{ minHeight: 88, paddingTop: 12, textAlignVertical: "top" }}
        />
        <Button label="Save profile" loading={saving === "profile"} onPress={saveProfile} />
      </Section>

      <Section title="Password">
        <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        <Field label="Repeat new password" value={password2} onChangeText={setPassword2} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        <Button label="Change password" kind="secondary" loading={saving === "password"} disabled={!password || !password2} onPress={savePassword} />
      </Section>
    </Screen>
  );
}
