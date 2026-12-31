import { Marked } from "marked";
import type { GoGovNotification } from "./gogov.js";

export type FeedMeta = {
  title: string;
  description: string;
  /** Human-facing page for the feed (the town's GOGov portal). */
  homeUrl: string;
  /** Absolute base URL the feeds are served from, if known (for self links). */
  selfBaseUrl?: string;
  site: string;
};

/** A notification normalised for feed output. */
export type FeedItem = {
  id: string;
  title: string;
  summary: string;
  html: string;
  published: Date;
  updated: Date;
  imageUrl?: string;
  categories: string[];
};

const markdown = new Marked({ gfm: true, breaks: true, async: false });

export function toFeedItem(n: GoGovNotification): FeedItem {
  const body = (n.body ?? "").trim();
  const tagline = (n.tagline ?? "").trim();
  let html = markdown.parse(body) as string;
  if (n.mainImageUrl && !body.includes(n.mainImageUrl)) {
    html = `<p><img src="${escapeXml(n.mainImageUrl)}" alt=""></p>\n${html}`;
  }
  if (tagline) html = `<p><strong>${escapeXml(tagline)}</strong></p>\n${html}`;

  return {
    id: String(n.id),
    title: n.headline.trim() || "(untitled)",
    summary: tagline || plainText(body),
    html: html.trim(),
    published: new Date(n.publishedAt ?? n.createdAt),
    updated: new Date(n.updatedAt),
    imageUrl: n.mainImageUrl ?? undefined,
    categories: (n.subscriptionGroups ?? []).map((g) => g.name),
  };
}

/** Strips Markdown to a short plain-text summary. */
function plainText(md: string, max = 280) {
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// XML 1.0 forbids most C0 control characters, even escaped.
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function escapeXml(value: string) {
  return value
    .replace(INVALID_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const itemLink = (meta: FeedMeta, item: FeedItem) =>
  `${meta.homeUrl}#notification-${item.id}`;

/** Stable, globally unique id that doesn't depend on where the add-on is hosted. */
const tagUri = (meta: FeedMeta, item?: FeedItem) =>
  `tag:govoutreach.com,2024:${meta.site}/notifications${item ? `/${item.id}` : ""}`;

const newest = (items: FeedItem[]) =>
  items.reduce<Date>(
    (max, i) => (i.updated > max ? i.updated : max),
    new Date(0),
  );

export function lastModified(items: FeedItem[]) {
  return newest(items);
}

export function renderRss(meta: FeedMeta, items: FeedItem[]): string {
  const e = escapeXml;
  const self = meta.selfBaseUrl
    ? `\n    <atom:link href="${e(`${meta.selfBaseUrl}/rss.xml`)}" rel="self" type="application/rss+xml"/>`
    : "";
  const entries = items
    .map((item) => {
      const media = item.imageUrl
        ? `\n      <media:content url="${e(item.imageUrl)}" medium="image"/>`
        : "";
      const categories = item.categories
        .map((c) => `\n      <category>${e(c)}</category>`)
        .join("");
      return `
    <item>
      <title>${e(item.title)}</title>
      <link>${e(itemLink(meta, item))}</link>
      <guid isPermaLink="false">${e(tagUri(meta, item))}</guid>
      <pubDate>${item.published.toUTCString()}</pubDate>
      <description>${e(item.summary)}</description>
      <content:encoded>${e(item.html)}</content:encoded>${categories}${media}
    </item>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${e(meta.title)}</title>
    <link>${e(meta.homeUrl)}</link>
    <description>${e(meta.description)}</description>
    <language>en-us</language>
    <lastBuildDate>${newest(items).toUTCString()}</lastBuildDate>
    <generator>gogov-feed-addon</generator>${self}${entries}
  </channel>
</rss>
`;
}

export function renderAtom(meta: FeedMeta, items: FeedItem[]): string {
  const e = escapeXml;
  const self = meta.selfBaseUrl
    ? `\n  <link rel="self" type="application/atom+xml" href="${e(`${meta.selfBaseUrl}/atom.xml`)}"/>`
    : "";
  const entries = items
    .map((item) => {
      const categories = item.categories
        .map((c) => `\n    <category term="${e(c)}"/>`)
        .join("");
      const enclosure = item.imageUrl
        ? `\n    <link rel="enclosure" href="${e(item.imageUrl)}"/>`
        : "";
      return `
  <entry>
    <id>${e(tagUri(meta, item))}</id>
    <title>${e(item.title)}</title>
    <link rel="alternate" type="text/html" href="${e(itemLink(meta, item))}"/>${enclosure}
    <published>${item.published.toISOString()}</published>
    <updated>${item.updated.toISOString()}</updated>
    <summary>${e(item.summary)}</summary>
    <content type="html">${e(item.html)}</content>${categories}
  </entry>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en-us">
  <id>${e(tagUri(meta))}</id>
  <title>${e(meta.title)}</title>
  <subtitle>${e(meta.description)}</subtitle>
  <link rel="alternate" type="text/html" href="${e(meta.homeUrl)}"/>${self}
  <updated>${newest(items).toISOString()}</updated>
  <author><name>${e(meta.title)}</name></author>
  <generator>gogov-feed-addon</generator>${entries}
</feed>
`;
}

/** JSON Feed 1.1 (https://jsonfeed.org/version/1.1) */
export function renderJsonFeed(meta: FeedMeta, items: FeedItem[]): string {
  return `${JSON.stringify(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: meta.title,
      description: meta.description,
      home_page_url: meta.homeUrl,
      ...(meta.selfBaseUrl
        ? { feed_url: `${meta.selfBaseUrl}/feed.json` }
        : {}),
      language: "en-US",
      items: items.map((item) => ({
        id: tagUri(meta, item),
        url: itemLink(meta, item),
        title: item.title,
        summary: item.summary,
        content_html: item.html,
        ...(item.imageUrl ? { image: item.imageUrl } : {}),
        date_published: item.published.toISOString(),
        date_modified: item.updated.toISOString(),
        tags: item.categories,
      })),
    },
    null,
    2,
  )}\n`;
}
