import { createHash } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  escapeXml,
  lastModified,
  renderAtom,
  renderJsonFeed,
  renderRss,
  type FeedItem,
  type FeedMeta,
} from "./feeds.js";

/** What the server serves; replaced wholesale on each successful refresh. */
export type Snapshot = {
  meta: FeedMeta;
  items: FeedItem[];
  fetchedAt: Date;
};

type Rendered = { body: string; etag: string; lastModified: string };

const FORMATS = {
  "/rss.xml": {
    type: "application/rss+xml; charset=utf-8",
    render: renderRss,
  },
  "/atom.xml": {
    type: "application/atom+xml; charset=utf-8",
    render: renderAtom,
  },
  "/feed.json": {
    type: "application/feed+json; charset=utf-8",
    render: renderJsonFeed,
  },
} as const;

type FeedPath = keyof typeof FORMATS;
const ALIASES: Record<string, FeedPath> = {
  "/feed.xml": "/rss.xml",
  "/rss": "/rss.xml",
  "/atom": "/atom.xml",
};

export type FeedServer = {
  server: Server;
  update: (snapshot: Snapshot) => void;
};

export function createFeedServer(
  getRefreshError: () => string | null = () => null,
): FeedServer {
  let snapshot: Snapshot | null = null;
  let cache = new Map<FeedPath, Rendered>();

  const rendered = (path: FeedPath): Rendered => {
    const hit = cache.get(path);
    if (hit) return hit;
    const body = FORMATS[path].render(snapshot!.meta, snapshot!.items);
    const entry = {
      body,
      etag: `"${createHash("sha1").update(body).digest("base64url")}"`,
      lastModified: lastModified(snapshot!.items).toUTCString(),
    };
    cache.set(path, entry);
    return entry;
  };

  const handle = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD" }).end();
      return;
    }
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    const path = (ALIASES[pathname] ?? pathname) as FeedPath | string;

    if (pathname === "/healthz") {
      // Always 200 while the server is up: an unreachable GOGov API is not fixed by a restart.
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          loaded: snapshot !== null,
          items: snapshot?.items.length ?? 0,
          fetchedAt: snapshot?.fetchedAt.toISOString() ?? null,
          lastError: getRefreshError(),
        }),
      );
      return;
    }

    if (pathname === "/") {
      res
        .writeHead(200, { "content-type": "text/html; charset=utf-8" })
        .end(req.method === "HEAD" ? undefined : indexPage(snapshot));
      return;
    }

    if (!(path in FORMATS)) {
      res.writeHead(404, { "content-type": "text/plain" }).end("Not found\n");
      return;
    }
    if (!snapshot) {
      res
        .writeHead(503, { "content-type": "text/plain", "retry-after": "60" })
        .end("Feed not loaded yet\n");
      return;
    }

    const feed = rendered(path as FeedPath);
    const headers = {
      "content-type": FORMATS[path as FeedPath].type,
      etag: feed.etag,
      "last-modified": feed.lastModified,
      "cache-control": "public, max-age=300",
    };
    if (req.headers["if-none-match"] === feed.etag) {
      res.writeHead(304, headers).end();
      return;
    }
    res
      .writeHead(200, headers)
      .end(req.method === "HEAD" ? undefined : feed.body);
  };

  return {
    server: createServer(handle),
    update: (next) => {
      snapshot = next;
      cache = new Map();
    },
  };
}

function indexPage(snapshot: Snapshot | null) {
  const e = escapeXml;
  const title = snapshot ? e(snapshot.meta.title) : "GOGov notifications feed";
  const status = snapshot
    ? `${snapshot.items.length} notifications, fetched ${e(snapshot.fetchedAt.toISOString())}`
    : "Not loaded yet";
  const latest = (snapshot?.items ?? [])
    .slice(0, 10)
    .map(
      (i) =>
        `<li>${e(i.published.toISOString().slice(0, 10))}: ${e(i.title)}</li>`,
    )
    .join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<link rel="alternate" type="application/rss+xml" title="${title} (RSS)" href="rss.xml">
<link rel="alternate" type="application/atom+xml" title="${title} (Atom)" href="atom.xml">
<link rel="alternate" type="application/feed+json" title="${title} (JSON Feed)" href="feed.json">
</head>
<body>
<h1>${title}</h1>
<p>${status}</p>
<ul>
<li><a href="rss.xml">RSS 2.0</a></li>
<li><a href="atom.xml">Atom 1.0</a></li>
<li><a href="feed.json">JSON Feed 1.1</a></li>
</ul>
<h2>Latest</h2>
<ul>${latest}</ul>
</body>
</html>
`;
}
