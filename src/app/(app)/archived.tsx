import { useMe } from "@/lib/auth";
import MemoStream from "@/components/MemoStream";
import { Empty, Screen } from "@/components/ui";
import { celString } from "@/lib/format";

export default function Archived() {
  const me = useMe();
  return (
    <Screen title="Archived" scroll={false}>
      <MemoStream
        filter={`creator == ${celString(me.name)}`}
        state="ARCHIVED"
        orderBy="create_time desc"
        empty={<Empty title="Nothing archived" body="Archive memos you're done with to keep your timeline tidy. Restore them here anytime." />}
      />
    </Screen>
  );
}
