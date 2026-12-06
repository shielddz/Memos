#!/usr/bin/env node
/**
 * Takes the README screenshots: the web build at phone size, signed in to a seeded server.
 *
 *   npx expo start --web                         # the app, on http://localhost:8081
 *   node dev/seed.mjs                            # sample data (use a freshly reset server)
 *   node dev/screenshots.mjs                     # writes docs/screenshots/*.png
 *
 * Settings come from the environment: MEMOS_URL (default http://localhost:5230), APP_URL
 * (default http://localhost:8081) and CHROMIUM (default "chromium"). Signs in as the seed's
 * demo account. Drives headless Chromium over the DevTools protocol, so it needs no packages.
 */
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MEMOS = (process.env.MEMOS_URL ?? "http://localhost:5230").replace(/\/$/, "");
const APP = (process.env.APP_URL ?? "http://localhost:8081").replace(/\/$/, "");
const CHROMIUM = process.env.CHROMIUM ?? "chromium";
const OUT = new URL("../docs/screenshots/", import.meta.url).pathname;
const PORT = 9333;
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(service, method, body, token) {
  const res = await fetch(`${MEMOS}/memos.api.${service}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${service}/${method}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

/** Minimal DevTools protocol client for one page. */
async function openPage() {
  const profile = mkdtempSync(join(tmpdir(), "memos-shots-"));
  const browser = spawn(
    CHROMIUM,
    ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "about:blank"],
    { stdio: "ignore" },
  );
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      .then((r) => r.json())
      .then((list) => list.find((t) => t.type === "page"))
      .catch(() => undefined);
  }
  if (!target) throw new Error(`Couldn't start ${CHROMIUM}. Set CHROMIUM to your Chromium or Chrome binary.`);

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else for (const l of listeners) l(msg);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const once = (method) =>
    new Promise((resolve) => {
      const l = (msg) => msg.method === method && (listeners.delete(l), resolve(msg.params));
      listeners.add(l);
    });
  const close = async () => {
    ws.close();
    const exited = new Promise((resolve) => browser.once("exit", resolve));
    browser.kill();
    await exited;
    rmSync(profile, { recursive: true, force: true });
  };
  return { send, once, close };
}

async function main() {
  // Sign in and find the memos the shots open.
  const { user, accessToken } = await rpc("AuthService", "SignIn", {
    passwordCredentials: { username: "demo", password: "demo-pass-123" },
  });
  const { memos = [] } = await rpc("MemoService", "ListMemos", { pageSize: 100 }, accessToken);
  const trip = memos.find((m) => m.content.startsWith("Trip to Lisbon"));
  const release = memos.find((m) => m.content.startsWith("## App release checklist"));
  if (!trip || !release) throw new Error("No seed data on this server. Run node dev/seed.mjs on a freshly reset server first.");

  const shots = [
    { file: "home", path: "/", waitFor: "Groceries" },
    { file: "memo", path: `/memo/${trip.name.split("/")[1]}`, waitFor: "Taberna" },
    {
      file: "compose",
      path: "/compose",
      waitFor: "Private",
      type: "Saturday market run\n\n- [ ] Tomatoes\n- [ ] Fresh basil\n- [ ] Flowers for the table\n\n#shopping",
    },
    { file: "search", path: "/search?tag=work", waitFor: "release checklist" },
    { file: "calendar", path: "/calendar", waitFor: "December" },
    { file: "inbox", path: "/inbox", waitFor: "Inbox" },
    { file: "explore", path: "/explore", waitFor: "Explore" },
    { file: "memo-dark", path: `/memo/${release.name.split("/")[1]}`, waitFor: "Play Store", dark: true },
  ];

  const page = await openPage();
  const { send, once } = page;
  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", PHONE);
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });

    const go = async (path) => {
      const loaded = once("Page.loadEventFired");
      await send("Page.navigate", { url: `${APP}${path}` });
      await loaded;
    };
    const textOnPage = (text) =>
      send("Runtime.evaluate", { expression: `document.body.innerText.includes(${JSON.stringify(text)})`, returnByValue: true }).then(
        (r) => r.result.value,
      );

    // Store the session the way the app does on web (src/lib/storage.ts falls back to localStorage).
    await go("/");
    const session = {
      "memos.baseUrl": MEMOS,
      "memos.token": accessToken,
      "memos.user": JSON.stringify(user),
      "prefs.theme": "system",
    };
    await send("Runtime.evaluate", {
      expression: Object.entries(session)
        .map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`)
        .join(""),
    });

    mkdirSync(OUT, { recursive: true });
    for (const shot of shots) {
      await send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-color-scheme", value: shot.dark ? "dark" : "light" }],
      });
      await go(shot.path);
      let found = false;
      for (let i = 0; i < 40 && !found; i++) {
        await sleep(250);
        found = await textOnPage(shot.waitFor);
      }
      if (!found) throw new Error(`${shot.file}: "${shot.waitFor}" never appeared on ${shot.path}`);
      if (shot.type) {
        await send("Runtime.evaluate", { expression: `document.querySelector("textarea, input")?.focus()` });
        await send("Input.insertText", { text: shot.type });
        await send("Runtime.evaluate", { expression: "document.activeElement?.blur()" }); // no focus ring
      }
      await sleep(1500); // images, fonts and the last refetch
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(OUT, `${shot.file}.png`), Buffer.from(data, "base64"));
      console.log(`docs/screenshots/${shot.file}.png`);
    }
  } finally {
    await page.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
