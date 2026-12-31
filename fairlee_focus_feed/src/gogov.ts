/**
 * Client for the public GOGov ("GovOutreach") notifications API that backs the
 * Fairlee Focus app and every other GOGov white-label town app.
 *
 * The endpoint is undocumented: it was found in the app.govoutreach.com web bundle.
 * The town is selected with the X-GOGOVAPPS-SITE header; no token is needed.
 */

export const API_BASE = "https://api.govoutreach.com";
export const SEARCH_PATH = "/core/notify/notification-content/search/public";

/** The API's own page size limit is unknown; 100 is known to work. */
const PAGE_SIZE = 100;

export type SubscriptionGroup = {
  id: number;
  name: string;
  nameTranslated?: string | null;
  visibility?: string;
};

/** One notification, as returned by the API (only the fields we use are typed). */
export type GoGovNotification = {
  id: number;
  headline: string;
  tagline: string | null;
  /** Markdown */
  body: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  mainImageUrl: string | null;
  subscriptionGroups?: SubscriptionGroup[];
  /** Opaque paging cursor: [sort timestamp, id] */
  cursor?: [number, string];
};

type SearchResponse = {
  total: number;
  data: GoGovNotification[];
};

export type FetchNotificationsOptions = {
  site: string;
  maxItems: number;
  apiBase?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

export class GoGovError extends Error {}

/** Fetches up to maxItems notifications, newest first, following the cursor across pages. */
export async function fetchNotifications({
  site,
  maxItems,
  apiBase = API_BASE,
  timeoutMs = 30_000,
  fetchImpl = fetch,
}: FetchNotificationsOptions): Promise<GoGovNotification[]> {
  const items: GoGovNotification[] = [];
  let cursor: string | undefined;

  while (items.length < maxItems) {
    const url = new URL(SEARCH_PATH, apiBase);
    url.searchParams.set(
      "take",
      String(Math.min(PAGE_SIZE, maxItems - items.length)),
    );
    if (cursor) url.searchParams.set("cursor", cursor);

    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: "application/json",
        "user-agent": "gogov-feed-addon",
        "x-gogovapps-site": site,
      },
    });
    const text = await response.text();
    if (!response.ok) {
      throw new GoGovError(
        `GET ${url} failed with status ${response.status}: ${apiMessage(text)}`,
      );
    }

    const page = JSON.parse(text) as SearchResponse;
    if (!Array.isArray(page.data)) {
      throw new GoGovError(`Unexpected response from ${url}`);
    }
    items.push(...page.data);

    const last = page.data.at(-1);
    if (!last?.cursor || items.length >= page.total) break;
    cursor = last.cursor.join(",");
  }

  return items.slice(0, maxItems);
}

function apiMessage(text: string) {
  try {
    return (JSON.parse(text) as { message?: string }).message ?? text;
  } catch {
    return text.slice(0, 200);
  }
}
