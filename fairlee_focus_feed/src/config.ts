import { readFileSync } from "node:fs";

export type AppConfig = {
  version: string;
  /** GOGov site slug, sent as X-GOGOVAPPS-SITE */
  site: string;
  title: string;
  maxItems: number;
  refreshIntervalMs: number;
  port: number;
  /** e.g. http://homeassistant.local:8099, used for self links; optional */
  publicUrl?: string;
};

const MINUTE = 60 * 1000;

function readVersion() {
  try {
    const pkg = readFileSync(new URL("../package.json", import.meta.url));
    return (JSON.parse(pkg.toString()) as { version: string }).version;
  } catch {
    return "unknown";
  }
}

const int = (value: string | undefined, fallback: number, min: number) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(min, parsed) : fallback;
};

/** Accepts an absolute http(s) URL; anything else is ignored with a warning. */
export function parsePublicUrl(
  value: string | undefined,
  warn: (message: string) => void = console.warn,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString().replace(/\/+$/, "");
    }
  } catch {
    // fall through
  }
  warn(
    `Ignoring public_url "${trimmed}": expected a URL like http://homeassistant.local:8099`,
  );
  return undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const site = (env.GOGOV_SITE || "fairleetownvt").trim();
  return {
    version: readVersion(),
    site,
    title: env.FEED_TITLE?.trim() || "Fairlee Focus notifications",
    maxItems: int(env.MAX_ITEMS, 50, 1),
    refreshIntervalMs: int(env.REFRESH_MINUTES, 15, 5) * MINUTE,
    port: int(env.PORT, 8099, 1),
    publicUrl: parsePublicUrl(env.PUBLIC_URL),
  };
}
