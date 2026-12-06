#!/usr/bin/env node
// Seeds a fresh local Memos instance (see dev/docker-compose.yml) with demo
// accounts and sample content so every screen of the app has something to show.
//
//   node dev/seed.mjs [baseUrl]
//
// Accounts created (local test values only):
//   demo / demo-pass-123  (admin)
//   alex / alex-pass-123  (regular user, comments and reacts on demo's memos)
import { deflateSync } from "node:zlib";

const BASE = (process.argv[2] ?? process.env.MEMOS_URL ?? "http://localhost:5230").replace(/\/$/, "");
const DEMO = { username: "demo", password: "demo-pass-123", displayName: "Demo" };
const ALEX = { username: "alex", password: "alex-pass-123", displayName: "Alex Rivera" };

async function call(service, method, body, token) {
  const res = await fetch(`${BASE}/memos.api.${service}/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`${service}.${method}: ${json.message ?? res.status}`);
  return json;
}

const signIn = async ({ username, password }) =>
  (await call("AuthService", "SignIn", { passwordCredentials: { username, password } })).accessToken;

const daysAgo = (d, h = 9) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, (d * 7) % 60, 0, 0);
  return t.toISOString();
};

// A small generated PNG (ink-blue gradient) so attachments have real image data.
function gradientPng(w = 480, h = 300) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w * 3 + 1) + 1 + x * 3;
      const t = x / w;
      const s = y / h;
      raw[i] = Math.round(30 + 200 * t * (1 - s) + 25 * s);
      raw[i + 1] = Math.round(38 + 120 * t * t + 60 * s);
      raw[i + 2] = Math.round(80 + 100 * (1 - t) + 40 * s);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  const profile = await fetch(`${BASE}/api/instance/profile`).then((r) => r.json());
  console.log(`Memos ${profile.version} at ${BASE}`);

  if (profile.needsSetup) {
    await call("UserService", "CreateUser", { user: { ...DEMO, role: "ADMIN" }, userId: DEMO.username });
    console.log("created admin demo");
  }
  const demo = await signIn(DEMO);

  try {
    await call("UserService", "CreateUser", { user: { ...ALEX, role: "USER" }, userId: ALEX.username }, demo);
    console.log("created user alex");
  } catch (e) {
    console.log(`alex: ${e.message}`);
  }
  const alex = await signIn(ALEX);

  await call(
    "UserService",
    "UpdateUser",
    {
      user: { name: "users/demo", displayName: "Demo", description: "Notes, lists and half-finished ideas." },
      updateMask: "displayName,description",
    },
    demo,
  );

  const memo = (content, extra = {}) =>
    call("MemoService", "CreateMemo", { memo: { content, visibility: "PRIVATE", ...extra } }, demo);

  const image = await call(
    "AttachmentService",
    "CreateAttachment",
    {
      attachment: { filename: "sunset-sketch.png", type: "image/png", content: gradientPng().toString("base64") },
    },
    demo,
  );
  const textFile = await call(
    "AttachmentService",
    "CreateAttachment",
    {
      attachment: {
        filename: "packing-list.txt",
        type: "text/plain",
        content: Buffer.from("passport\ncharger\nrain jacket\n").toString("base64"),
      },
    },
    demo,
  );

  const groceries = await memo(
    `# Groceries\n\n- [ ] Oat milk\n- [x] Sourdough loaf\n- [ ] Lemons (3)\n- [ ] Coffee beans, the Ethiopian ones\n- [x] Eggs\n\n#shopping #home`,
    { createTime: daysAgo(0, 8), updateTime: daysAgo(0, 8) },
  );
  await call("MemoService", "UpdateMemo", { memo: { name: groceries.name, pinned: true }, updateMask: "pinned" }, demo);

  const roadmap = await memo(
    `## App release checklist\n\n1. Freeze features on **Friday**\n2. Run the full test pass\n3. Write release notes\n\n- [x] Bump version\n- [ ] Update screenshots\n- [ ] Tag the release\n\nSee the [Expo docs](https://docs.expo.dev) for build steps. #work #release`,
    { visibility: "PROTECTED", createTime: daysAgo(0, 11), updateTime: daysAgo(0, 11) },
  );

  await memo(
    "Morning walk along the river. The fog sat right on the water and the herons didn't care at all. #journal",
    {
      createTime: daysAgo(1, 7),
      updateTime: daysAgo(1, 7),
      location: { placeholder: "Riverside path", latitude: 48.8566, longitude: 2.3522 },
      attachments: [{ name: image.name }],
    },
  );

  await memo(
    "Handy shell one-liner to find the biggest folders:\n\n```bash\ndu -h --max-depth=1 | sort -hr | head\n```\n\nAnd inline: `git log --oneline -5` #til #code",
    { visibility: "PUBLIC", createTime: daysAgo(1, 15), updateTime: daysAgo(1, 15) },
  );

  await memo(
    "> The best way to get a good idea is to get a lot of ideas.\n\nBrainstorm for the weekend project:\n\n- a plant watering tracker\n- *tiny* recipe scaler\n- ~~another todo app~~ #ideas",
    { createTime: daysAgo(2, 20), updateTime: daysAgo(2, 20) },
  );

  const trip = await memo(
    "Trip to Lisbon in March 🇵🇹\n\n- [ ] Book flights\n- [ ] Find a place near Alfama\n- [x] Ask Alex for restaurant tips\n\nPacking list attached. #travel",
    { visibility: "PROTECTED", createTime: daysAgo(3, 18), updateTime: daysAgo(3, 18), attachments: [{ name: textFile.name }] },
  );

  await memo(`Follow-up on the trip plan: tram 28 early in the morning, before the crowds.`, {
    createTime: daysAgo(3, 19),
    updateTime: daysAgo(3, 19),
    relations: [{ memo: { name: "" }, relatedMemo: { name: trip.name }, type: "REFERENCE" }],
  });

  for (let d = 5; d < 40; d += 3) {
    await memo(
      [
        "Read 30 pages tonight. #reading",
        "Gym: squats 5x5, felt strong. #health",
        "Called mom. She wants the photos from the summer. #family",
        "Bug in the sync code was a timezone issue, as always. #work",
      ][d % 4],
      { createTime: daysAgo(d, 21), updateTime: daysAgo(d, 21) },
    );
  }

  const old = await memo("Old draft about the garden shed. Not needed anymore. #home", {
    createTime: daysAgo(45),
    updateTime: daysAgo(45),
  });
  await call("MemoService", "UpdateMemo", { memo: { name: old.name, state: "ARCHIVED" }, updateMask: "state" }, demo);

  // Alex comments, mentions and reacts, which also fills demo's inbox.
  await call(
    "MemoService",
    "CreateMemo",
    { memo: { content: "Try Taberna da Rua das Flores, get there early! @demo", visibility: "PROTECTED", parent: trip.name } },
    alex,
  ).catch((e) => console.log(`comment: ${e.message}`));
  await call(
    "MemoService",
    "CreateMemo",
    { memo: { content: "Nice list. Don't forget the screenshots on the Play Store too.", visibility: "PROTECTED", parent: roadmap.name } },
    alex,
  ).catch((e) => console.log(`comment: ${e.message}`));
  for (const [target, emoji] of [
    [roadmap.name, "🚀"],
    [roadmap.name, "👍"],
  ]) {
    await call("MemoService", "UpsertMemoReaction", { parent: target, reaction: { reactionType: emoji } }, alex).catch(
      (e) => console.log(`reaction: ${e.message}`),
    );
  }
  await call("MemoService", "UpsertMemoReaction", { parent: roadmap.name, reaction: { reactionType: "🚀" } }, demo);

  await call(
    "UserService",
    "CreateMemoView",
    { parent: "users/demo", memoView: { title: "Open tasks", filter: "has_incomplete_tasks == true", icon: { emoji: "✅" } } },
    demo,
  );
  await call(
    "UserService",
    "CreateMemoView",
    { parent: "users/demo", memoView: { title: "Work", filter: '"work" in tags', icon: { emoji: "💼" } } },
    demo,
  );

  try {
    const space = await call(
      "SpaceService",
      "CreateSpace",
      { space: { title: "Household", description: "Shared lists for the flat", icon: { emoji: "🏠" } }, spaceId: "household" },
      alex,
    );
    await call(
      "SpaceService",
      "CreateSpaceInvitation",
      { parent: space.name, spaceInvitation: { invitee: "users/demo", role: "USER" } },
      alex,
    );
    await call(
      "MemoService",
      "CreateMemo",
      { memo: { content: "Cleaning rota\n\n- [ ] Kitchen (Alex)\n- [ ] Bathroom (Demo)", visibility: "SPACE", space: space.name } },
      alex,
    );
  } catch (e) {
    console.log(`space: ${e.message}`);
  }

  console.log("seed complete. Sign in as demo / demo-pass-123");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
