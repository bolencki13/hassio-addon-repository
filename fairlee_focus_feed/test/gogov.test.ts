import { describe, expect, it, vi } from "vitest";
import { fetchNotifications, GoGovError } from "../src/gogov.js";
import { page } from "./helpers.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe("fetchNotifications", () => {
  it("selects the town with the X-GOGOVAPPS-SITE header", async () => {
    const fetchImpl = vi.fn(async () => json({ total: 5, data: page.data }));
    const items = await fetchNotifications({
      site: "fairleetownvt",
      maxItems: 50,
      fetchImpl,
    });

    expect(items).toHaveLength(5);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(url.toString()).toBe(
      "https://api.govoutreach.com/core/notify/notification-content/search/public?take=50",
    );
    expect((init.headers as Record<string, string>)["x-gogovapps-site"]).toBe(
      "fairleetownvt",
    );
  });

  it("follows the cursor of the last item across pages", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({ total: 5, data: page.data.slice(0, 2) }))
      .mockResolvedValueOnce(json({ total: 5, data: page.data.slice(2, 4) }));

    const items = await fetchNotifications({
      site: "fairleetownvt",
      maxItems: 4,
      fetchImpl,
    });

    expect(items.map((i) => i.id)).toEqual(
      page.data.slice(0, 4).map((i) => i.id),
    );
    const second = fetchImpl.mock.calls[1]![0] as URL;
    expect(second.searchParams.get("take")).toBe("2");
    expect(second.searchParams.get("cursor")).toBe(
      page.data[1]!.cursor!.join(","),
    );
  });

  it("stops when every notification has been fetched", async () => {
    const fetchImpl = vi.fn(async () => json({ total: 5, data: page.data }));
    await fetchNotifications({ site: "x", maxItems: 500, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reports the API's error message", async () => {
    const fetchImpl = vi.fn(async () =>
      json({ statusCode: 400, message: 'Site "nope" does not exist' }, 400),
    );
    await expect(
      fetchNotifications({ site: "nope", maxItems: 5, fetchImpl }),
    ).rejects.toThrow(
      new GoGovError(
        'GET https://api.govoutreach.com/core/notify/notification-content/search/public?take=5 failed with status 400: Site "nope" does not exist',
      ),
    );
  });
});
