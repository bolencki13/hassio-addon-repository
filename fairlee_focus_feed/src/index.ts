import { startApp } from "./app.js";
import { loadConfig } from "./config.js";
import { fetchNotifications } from "./gogov.js";
import { createFeedServer } from "./server.js";

const config = loadConfig();

console.log(
  `GOGov notifications feed v${config.version} for site "${config.site}", ` +
    `refreshing every ${config.refreshIntervalMs / 60_000} min`,
);

// Only called per request, after app is defined below
const { server, update } = createFeedServer(() => app.lastError());

const app = startApp({
  meta: {
    title: config.title,
    description: `Notifications published by ${config.site} through GOGov`,
    homeUrl: `https://app.govoutreach.com/${encodeURIComponent(config.site)}/public`,
    selfBaseUrl: config.publicUrl,
    site: config.site,
  },
  fetchNotifications: () =>
    fetchNotifications({ site: config.site, maxItems: config.maxItems }),
  publish: update,
  refreshIntervalMs: config.refreshIntervalMs,
});

server.listen(config.port, () => {
  const base = config.publicUrl ?? `http://<host>:${config.port}`;
  console.log(
    `Serving feeds on port ${config.port}:\n` +
      ["rss.xml", "atom.xml", "feed.json"]
        .map((path) => `  ${base}/${path}`)
        .join("\n"),
  );
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    console.log(`Received ${signal}, shutting down`);
    app.stop();
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
