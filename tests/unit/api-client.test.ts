import { api, ApiError, attachmentUrl, authHeaders, avatarUrl, configureClient, getSession, hasScheme, memoId, normalizeBaseUrl } from "@/lib/api";

const BASE = "https://memos.example.com";

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  configureClient({ baseUrl: BASE, token: "pat-123" });
});

describe("server address", () => {
  it("detects a typed scheme", () => {
    expect(hasScheme("http://192.168.1.20:5230")).toBe(true);
    expect(hasScheme(" HTTPS://memos.example.com")).toBe(true);
    expect(hasScheme("memos.example.com")).toBe(false);
  });

  it.each([
    ["memos.example.com", "https://memos.example.com"],
    ["  memos.example.com/  ", "https://memos.example.com"],
    ["http://192.168.1.20:5230/", "http://192.168.1.20:5230"],
    ["https://example.com/memos//", "https://example.com/memos"],
    ["", ""],
  ])("normalizes %p to %p", (input, out) => {
    expect(normalizeBaseUrl(input)).toBe(out);
  });

  it("normalizes the address when the client is configured", () => {
    configureClient({ baseUrl: "memos.example.com/", token: null });
    expect(getSession().baseUrl).toBe(BASE);
  });
});

describe("URLs and headers", () => {
  it("sends the token as a Bearer header only when signed in", () => {
    expect(authHeaders()).toEqual({ Authorization: "Bearer pat-123" });
    configureClient({ baseUrl: BASE, token: null });
    expect(authHeaders()).toEqual({});
  });

  it("builds attachment URLs with an encoded filename", () => {
    const a = { name: "attachments/abc", filename: "trip plan.pdf", type: "application/pdf" };
    expect(attachmentUrl(a)).toBe(`${BASE}/file/attachments/abc/trip%20plan.pdf`);
    expect(attachmentUrl(a, { thumbnail: true })).toBe(`${BASE}/file/attachments/abc/trip%20plan.pdf?thumbnail=true`);
  });

  it("uses an attachment's external link as is", () => {
    expect(attachmentUrl({ name: "attachments/x", filename: "x.png", type: "image/png", externalLink: "https://cdn/x.png" })).toBe(
      "https://cdn/x.png",
    );
  });

  it("resolves relative avatar URLs against the server", () => {
    expect(avatarUrl({ avatarUrl: "/file/users/1/avatar" })).toBe(`${BASE}/file/users/1/avatar`);
    expect(avatarUrl({ avatarUrl: "data:image/png;base64,AAA" })).toBe("data:image/png;base64,AAA");
    expect(avatarUrl({ avatarUrl: "" })).toBeUndefined();
    expect(avatarUrl(null)).toBeUndefined();
  });

  it("takes the id from a resource name", () => {
    expect(memoId("memos/abc123")).toBe("abc123");
  });
});

describe("Connect RPC calls", () => {
  it("POSTs JSON to /memos.api.<Service>/<Method> with auth", async () => {
    fetchMock.mockReturnValue(reply(200, { name: "memos/1", content: "hi" }));
    await expect(api.getMemo("memos/1")).resolves.toMatchObject({ content: "hi" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/memos.api.MemoService/GetMemo`);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      Authorization: "Bearer pat-123",
    });
    expect(JSON.parse(init.body)).toEqual({ name: "memos/1" });
  });

  it("sends update masks as comma-separated camelCase paths", async () => {
    fetchMock.mockReturnValue(reply(200, { name: "memos/1" }));
    await api.updateMemo({ name: "memos/1", content: "x", pinned: true }, ["content", "pinned"]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).updateMask).toBe("content,pinned");
  });

  it("turns a Connect error into an ApiError with the server's message", async () => {
    fetchMock.mockReturnValue(reply(404, { code: "not_found", message: "memo not found" }));
    const err = await api.getMemo("memos/missing").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ message: "memo not found", code: "not_found", status: 404 });
    expect(err.isAuth).toBe(false);
  });

  it("reports a lost session once the token is rejected", async () => {
    const onAuthLost = jest.fn();
    configureClient({ baseUrl: BASE, token: "expired" }, onAuthLost);
    fetchMock.mockReturnValue(reply(401, { code: "unauthenticated", message: "token expired" }));
    const err = await api.currentUser().catch((e) => e);
    expect(err.isAuth).toBe(true);
    expect(onAuthLost).toHaveBeenCalledTimes(1);
  });

  it("does not report a lost session for a failed sign-in (no token yet)", async () => {
    const onAuthLost = jest.fn();
    configureClient({ baseUrl: BASE, token: null }, onAuthLost);
    fetchMock.mockReturnValue(reply(401, { code: "unauthenticated", message: "wrong password" }));
    await expect(api.signIn(BASE, "demo", "nope")).rejects.toMatchObject({ message: "wrong password" });
    expect(onAuthLost).not.toHaveBeenCalled();
  });

  it("explains an unreachable server", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await expect(api.getMemo("memos/1")).rejects.toMatchObject({ code: "unavailable", status: 0 });
  });

  it("explains a server that isn't Memos", async () => {
    fetchMock.mockReturnValue(reply(200, "<html>router login</html>"));
    await expect(api.getMemo("memos/1")).rejects.toMatchObject({ code: "unknown" });
  });

  it("refuses to call without a server address", async () => {
    configureClient({ baseUrl: "", token: null });
    await expect(api.getMemo("memos/1")).rejects.toMatchObject({ code: "failed_precondition" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("instance profile", () => {
  it("reads the public profile endpoint of the typed address", async () => {
    fetchMock.mockReturnValue(reply(200, { version: "26.11.3" }));
    await expect(api.instanceProfile("memos.example.com")).resolves.toEqual({ version: "26.11.3" });
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/api/instance/profile`);
  });

  it("says no Memos server was found on a 404", async () => {
    fetchMock.mockReturnValue(reply(404, "not found"));
    await expect(api.instanceProfile(BASE)).rejects.toMatchObject({ code: "not_found" });
  });
});
