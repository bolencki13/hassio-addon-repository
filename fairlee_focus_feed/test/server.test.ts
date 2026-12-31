import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startApp, type App } from "../src/app.js";
import { createFeedServer, type FeedServer } from "../src/server.js";
import { meta, page, silentLogger } from "./helpers.js";

let feeds: FeedServer;
let app: App | undefined;

async function serve() {
  feeds = createFeedServer(() => app?.lastError() ?? null);
  await new Promise<void>((resolve) =>
    feeds.server.listen(0, "127.0.0.1", resolve),
  );
  const { port } = feeds.server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  app?.stop();
  app = undefined;
  await new Promise((resolve) => feeds.server.close(resolve));
});

describe("feed server", () => {
  it("answers 503 until the first refresh succeeds", async () => {
    const base = await serve();
    const res = await fetch(`${base}/rss.xml`);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("60");
  });

  it("serves every format, with conditional GET", async () => {
    const base = await serve();
    app = startApp({
      meta,
      fetchNotifications: async () => page.data,
      publish: feeds.update,
      refreshIntervalMs: 60_000,
      logger: silentLogger,
    });
    await app.ready;

    for (const [path, type] of [
      ["/rss.xml", "application/rss+xml"],
      ["/feed.xml", "application/rss+xml"],
      ["/atom.xml", "application/atom+xml"],
      ["/feed.json", "application/feed+json"],
    ]) {
      const res = await fetch(base + path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type")).toContain(type);
      expect(await res.text()).toContain("Holiday Potluck");
    }

    const first = await fetch(`${base}/rss.xml`);
    const etag = first.headers.get("etag")!;
    expect(first.headers.get("last-modified")).toBe(
      "Wed, 16 Dec 2026 20:28:22 GMT",
    );
    const again = await fetch(`${base}/rss.xml`, {
      headers: { "if-none-match": etag },
    });
    expect(again.status).toBe(304);

    expect((await fetch(`${base}/nope`)).status).toBe(404);
    expect((await fetch(`${base}/rss.xml`, { method: "POST" })).status).toBe(
      405,
    );
  });

  it("keeps the last good feed when a refresh fails and reports it", async () => {
    const base = await serve();
    const fetchNotifications = vi
      .fn()
      .mockResolvedValueOnce(page.data)
      .mockRejectedValueOnce(new Error("GOGov is down"));
    app = startApp({
      meta,
      fetchNotifications,
      publish: feeds.update,
      refreshIntervalMs: 60_000,
      logger: silentLogger,
    });
    await app.ready;
    await app.refresh();

    expect((await fetch(`${base}/atom.xml`)).status).toBe(200);
    const health = await (await fetch(`${base}/healthz`)).json();
    expect(health).toMatchObject({
      loaded: true,
      items: 5,
      lastError: "GOGov is down",
    });
  });
});
