import { XMLParser, XMLValidator } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import {
  escapeXml,
  renderAtom,
  renderJsonFeed,
  renderRss,
  toFeedItem,
} from "../src/feeds.js";
import { meta, page } from "./helpers.js";

const items = page.data.map(toFeedItem);
const parser = new XMLParser({ ignoreAttributes: false });

describe("toFeedItem", () => {
  it("renders the Markdown body to HTML and keeps the image", () => {
    const item = items[0]!;
    expect(item.title).toBe("Town Office's - Closed Next Week Dec 21 - 25th");
    expect(item.html).toMatch(
      /^<p><img src="https:\/\/content\.govoutreach\.com\/.+" alt=""><\/p>$/,
    );
    expect(item.published.toISOString()).toBe("2026-12-16T20:27:52.080Z");
    expect(item.categories).toEqual(["All"]);
  });

  it("leads with the tagline and summarises text bodies", () => {
    const water = items.find((i) => i.id === "78242")!;
    expect(water.summary).toBe("Water System Service Planned");
    expect(
      water.html.startsWith(
        "<p><strong>Water System Service Planned</strong></p>",
      ),
    ).toBe(true);
    expect(water.html).toContain("<p>During flushing");
  });

  it("adds mainImageUrl when the body doesn't already show it", () => {
    const item = toFeedItem({
      ...page.data[4]!,
      tagline: "",
      body: "Hello *world*",
      mainImageUrl: "https://example.com/a.png",
    });
    expect(item.html).toBe(
      '<p><img src="https://example.com/a.png" alt=""></p>\n<p>Hello <em>world</em></p>',
    );
    expect(item.summary).toBe("Hello world");
  });
});

describe("escapeXml", () => {
  it("escapes markup and drops characters XML can't hold", () => {
    expect(escapeXml(`<a href="x">'&'</a>\u0007`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;",
    );
  });
});

describe("renderRss", () => {
  const xml = renderRss({ ...meta, selfBaseUrl: "http://ha:8099" }, items);

  it("is well-formed RSS 2.0 with one item per notification", () => {
    expect(XMLValidator.validate(xml)).toBe(true);
    const channel = parser.parse(xml).rss.channel;
    expect(channel.title).toBe(meta.title);
    expect(channel["atom:link"]["@_href"]).toBe("http://ha:8099/rss.xml");
    expect(channel.item).toHaveLength(items.length);
    expect(channel.item[0].guid["#text"]).toBe(
      "tag:govoutreach.com,2024:fairleetownvt/notifications/83021",
    );
    expect(channel.item[0].pubDate).toBe("Wed, 16 Dec 2026 20:27:52 GMT");
    expect(channel.item[0]["content:encoded"]).toContain("<img src=");
  });
});

describe("renderAtom", () => {
  it("is well-formed Atom with ids and updated times", () => {
    const xml = renderAtom(meta, items);
    expect(XMLValidator.validate(xml)).toBe(true);
    const feed = parser.parse(xml).feed;
    expect(feed.entry).toHaveLength(items.length);
    expect(feed.updated).toBe("2026-12-16T20:28:22.560Z");
    expect(feed.entry[0].content["@_type"]).toBe("html");
  });
});

describe("renderJsonFeed", () => {
  it("is JSON Feed 1.1", () => {
    const feed = JSON.parse(renderJsonFeed(meta, items));
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.feed_url).toBeUndefined();
    expect(feed.items[0]).toMatchObject({
      id: "tag:govoutreach.com,2024:fairleetownvt/notifications/83021",
      title: "Town Office's - Closed Next Week Dec 21 - 25th",
      date_published: "2026-12-16T20:27:52.080Z",
      tags: ["All"],
    });
  });
});
