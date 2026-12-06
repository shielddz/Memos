import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Avatar, Button, Chip, ErrorNote, Field, IconButton, Loading, Screen, Sheet, T } from "@/components/ui";
import { api, User } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { space, useTheme } from "@/lib/theme";

/** Administrators manage the accounts on the server. */
export default function Members() {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: api.listUsers });
  const [creating, setCreating] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<User["role"]>("USER");

  const create = useMutation({
    mutationFn: () => api.adminCreateUser({ username: username.trim(), password, role }),
    onSuccess: () => {
      setCreating(false);
      setUsername("");
      setPassword("");
      setRole("USER");
      void qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e: Error) => notify("Couldn't create the account", e.message),
  });

  return (
    <Screen title="Members" actions={<IconButton icon={Plus} label="Add member" onPress={() => setCreating(true)} />}>
      {users.isLoading && <Loading />}
      {users.error ? <ErrorNote error={users.error} /> : null}
      {users.data?.map((u) => (
        <View key={u.name} style={{ flexDirection: "row", alignItems: "center", gap: space.md, borderBottomWidth: 0.5, borderBottomColor: c.rule, paddingBottom: space.sm }}>
          <Avatar user={u} size={36} />
          <View style={{ flex: 1 }}>
            <T variant="uiBold">{u.displayName || u.username}</T>
            <T variant="caption" muted>
              @{u.username}   {u.role === "ADMIN" ? "Administrator" : "Member"}{u.state === "ARCHIVED" ? "   Deactivated" : ""}
            </T>
          </View>
          {u.name !== me.name && (
            <IconButton
              icon={Trash2}
              label={`Delete ${u.username}`}
              color={c.inkMuted}
              size={20}
              onPress={async () => {
                if (!(await confirm(`Delete @${u.username}?`, "Their account and memos are removed from the server for good.", "Delete"))) return;
                await api.deleteUser(u.name).catch((e) => notify("Couldn't delete", e.message));
                void qc.invalidateQueries({ queryKey: ["users"] });
              }}
            />
          )}
        </View>
      ))}
      <Sheet visible={creating} onClose={() => setCreating(false)} title="Add member">
        <View style={{ gap: space.md }}>
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="off" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Chip label="Member" selected={role === "USER"} onPress={() => setRole("USER")} />
            <Chip label="Administrator" selected={role === "ADMIN"} onPress={() => setRole("ADMIN")} />
          </View>
          <Button label="Create account" loading={create.isPending} disabled={!username.trim() || !password} onPress={() => create.mutate()} />
        </View>
      </Sheet>
    </Screen>
  );
}
