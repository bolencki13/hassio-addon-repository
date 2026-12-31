import { toFeedItem, type FeedMeta } from "./feeds.js";
import type { GoGovNotification } from "./gogov.js";
import type { Snapshot } from "./server.js";

export type Logger = Pick<Console, "log" | "error">;

export type AppOptions = {
  meta: FeedMeta;
  fetchNotifications: () => Promise<GoGovNotification[]>;
  publish: (snapshot: Snapshot) => void;
  refreshIntervalMs: number;
  now?: () => Date;
  logger?: Logger;
};

export type App = {
  /** Fetches the notifications and publishes them. Never rejects. */
  refresh: () => Promise<void>;
  /** Resolves once the first refresh has finished (successfully or not). */
  ready: Promise<void>;
  /** Message of the last failed refresh, or null if the last one succeeded. */
  lastError: () => string | null;
  stop: () => void;
};

export function startApp({
  meta,
  fetchNotifications,
  publish,
  refreshIntervalMs,
  now = () => new Date(),
  logger = console,
}: AppOptions): App {
  let lastError: string | null = null;
  let newestId: string | undefined;

  const refresh = async () => {
    try {
      const items = (await fetchNotifications()).map(toFeedItem);
      publish({ meta, items, fetchedAt: now() });
      lastError = null;

      const top = items[0];
      if (top && top.id !== newestId) {
        logger.log(
          `Refreshed ${items.length} notifications; newest: ${top.title}`,
        );
        newestId = top.id;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      logger.error("Refresh failed; keeping previous feed:", lastError);
    }
  };

  const timer = setInterval(refresh, refreshIntervalMs);
  const ready = refresh();

  return {
    refresh,
    ready,
    lastError: () => lastError,
    stop: () => clearInterval(timer),
  };
}
