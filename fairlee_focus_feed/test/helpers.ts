import { readFileSync } from "node:fs";
import type { GoGovNotification } from "../src/gogov.js";

export const page = JSON.parse(
  readFileSync(
    new URL("./fixtures/notifications-page.json", import.meta.url),
    "utf8",
  ),
) as { total: number; data: GoGovNotification[] };

export const meta = {
  title: "Fairlee Focus notifications",
  description: "Notifications published by fairleetownvt through GOGov",
  homeUrl: "https://app.govoutreach.com/fairleetownvt/public",
  site: "fairleetownvt",
};

export const silentLogger = { log: () => {}, error: () => {} };
