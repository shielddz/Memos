import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Plus, UsersRound } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, Empty, ErrorNote, Field, IconButton, Loading, Row, Screen, Sheet, T } from "@/components/ui";
import { api, memoId } from "@/lib/api";
import { notify } from "@/lib/confirm";
import { space } from "@/lib/theme";

export default function Spaces() {
  const qc = useQueryClient();
  const spaces = useQuery({ queryKey: ["spaces"], queryFn: api.listSpaces });
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [emoji, setEmoji] = useState("");

  const create = useMutation({
    mutationFn: () => api.createSpace({ title: title.trim(), description: description.trim(), icon: emoji ? { emoji } : undefined }),
    onSuccess: (s) => {
      setCreating(false);
      setTitle("");
      setDescription("");
      setEmoji("");
      void qc.invalidateQueries({ queryKey: ["spaces"] });
      router.push({ pathname: "/spaces/[id]", params: { id: memoId(s.name) } });
    },
    onError: (e: Error) => notify("Couldn't create the space", e.message),
  });

  return (
    <Screen title="Spaces" actions={<IconButton icon={Plus} label="New space" onPress={() => setCreating(true)} />}>
      <T variant="body" muted>
        A space is a shared timeline. Members see memos placed in it, and can add their own.
      </T>
      {spaces.isLoading && <Loading />}
      {spaces.error ? <ErrorNote error={spaces.error} onRetry={() => spaces.refetch()} /> : null}
      {spaces.data?.length === 0 && (
        <Empty
          title="No spaces yet"
          body="Create one for your household, a project, or a group of friends, then invite people by username."
          action={<Button label="New space" icon={Plus} onPress={() => setCreating(true)} />}
        />
      )}
      <View>
        {spaces.data?.map((s) => (
          <Row
            key={s.name}
            icon={s.icon?.emoji ? undefined : UsersRound}
            label={`${s.icon?.emoji ? `${s.icon.emoji}  ` : ""}${s.title}`}
            detail={[s.description, `${s.memberCount ?? 1} member${s.memberCount === 1 ? "" : "s"}${s.currentUserRole === "ADMIN" ? ", you manage it" : ""}`].filter(Boolean).join("\n")}
            onPress={() => router.push({ pathname: "/spaces/[id]", params: { id: memoId(s.name) } })}
          />
        ))}
      </View>
      <Sheet visible={creating} onClose={() => setCreating(false)} title="New space">
        <View style={{ gap: space.md }}>
          <Field label="Name" value={title} onChangeText={setTitle} placeholder="Household" />
          <Field label="Description" value={description} onChangeText={setDescription} placeholder="Shared lists for the flat" hint="Optional" />
          <Field label="Emoji" value={emoji} onChangeText={setEmoji} placeholder="🏠" hint="Optional" />
          <Button label="Create space" loading={create.isPending} disabled={!title.trim()} onPress={() => create.mutate()} />
        </View>
      </Sheet>
    </Screen>
  );
}
