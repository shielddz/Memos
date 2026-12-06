import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { LogOut, PenLine, Trash2, UserPlus } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import MemoStream from "@/components/MemoStream";
import { Avatar, Button, Empty, Field, IconButton, Screen, Sheet, T } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { confirm, notify } from "@/lib/confirm";
import { celString } from "@/lib/format";
import { displayName, useUser } from "@/lib/memos";
import { space, useTheme } from "@/lib/theme";
import { goBack } from "@/lib/nav";

export default function SpaceDetail() {
  const c = useTheme();
  const me = useMe();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const name = `spaces/${id}`;
  const sp = useQuery({ queryKey: ["spaces", name], queryFn: () => api.getSpace(name) });
  const members = useQuery({ queryKey: ["spaces", name, "members"], queryFn: () => api.listSpaceMembers(name) });
  const [inviting, setInviting] = useState(false);
  const [username, setUsername] = useState("");
  const isAdmin = sp.data?.currentUserRole === "ADMIN";
  const myMembership = members.data?.find((m) => m.user === me.name);

  const invite = useMutation({
    mutationFn: () => api.inviteToSpace(name, `users/${username.trim().replace(/^@/, "")}`),
    onSuccess: () => {
      setInviting(false);
      notify("Invitation sent", `@${username.trim()} will see it in their inbox.`);
      setUsername("");
    },
    onError: (e: Error) => notify("Couldn't send the invitation", e.message),
  });

  const leave = async () => {
    if (!myMembership) return;
    if (!(await confirm(`Leave ${sp.data?.title}?`, "You'll stop seeing memos placed in this space.", "Leave"))) return;
    await api.leaveSpace(myMembership.name).catch((e) => notify("Couldn't leave", e.message));
    await qc.invalidateQueries({ queryKey: ["spaces"] });
    goBack();
  };

  const remove = async () => {
    if (!(await confirm(`Delete ${sp.data?.title}?`, "The space is deleted for every member. This can't be undone.", "Delete"))) return;
    try {
      await api.deleteSpace(name);
      await qc.invalidateQueries({ queryKey: ["spaces"] });
      goBack();
    } catch (e: any) {
      notify("Couldn't delete the space", e.message);
    }
  };

  const header = (
    <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>
      {sp.data?.description ? <T variant="body" muted>{sp.data.description}</T> : null}
      <View style={{ gap: space.sm }}>
        <T variant="uiBold">Members</T>
        {members.data?.map((m) => <Member key={m.name} user={m.user} role={m.role} />)}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label="Write here" icon={PenLine} compact onPress={() => router.push({ pathname: "/compose", params: { space: id } })} />
        {isAdmin && <Button label="Invite" icon={UserPlus} kind="secondary" compact onPress={() => setInviting(true)} />}
        {myMembership && !isAdmin && <Button label="Leave" icon={LogOut} kind="secondary" compact onPress={leave} />}
      </View>
    </View>
  );

  return (
    <Screen
      title={`${sp.data?.icon?.emoji ? `${sp.data.icon.emoji} ` : ""}${sp.data?.title ?? "Space"}`}
      scroll={false}
      actions={isAdmin ? <IconButton icon={Trash2} label="Delete space" color={c.danger} onPress={remove} /> : null}
    >
      <MemoStream
        filter={`space == ${celString(name)} && parent == null`}
        orderBy="create_time desc"
        showCreator
        header={header}
        empty={<Empty title="Nothing here yet" body="Memos placed in this space appear here for every member." />}
      />
      <Sheet visible={inviting} onClose={() => setInviting(false)} title="Invite someone">
        <View style={{ gap: space.md }}>
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="alex"
            hint="They need an account on this server."
          />
          <Button label="Send invitation" loading={invite.isPending} disabled={!username.trim()} onPress={() => invite.mutate()} />
        </View>
      </Sheet>
    </Screen>
  );
}

function Member({ user, role }: { user: string; role: string }) {
  const u = useUser(user).data;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 36 }}>
      <Avatar user={u} size={28} />
      <T style={{ flex: 1 }}>{displayName(u, user.replace("users/", ""))}</T>
      {role === "ADMIN" && (
        <T variant="caption" muted>
          Manager
        </T>
      )}
    </View>
  );
}
