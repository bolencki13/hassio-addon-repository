# Fairlee Focus notifications feed

Polls the notifications shown in the [Fairlee Focus](https://apps.apple.com/us/app/fairlee-focus/id6499055121)
app and republishes them as feeds:

| Path         | Format                                                           |
| ------------ | ---------------------------------------------------------------- |
| `/rss.xml`   | RSS 2.0 (also at `/feed.xml`), with `content:encoded` and images |
| `/atom.xml`  | Atom 1.0                                                         |
| `/feed.json` | [JSON Feed 1.1](https://jsonfeed.org/version/1.1)                |
| `/`          | Small status page listing the feeds and latest notifications     |
| `/healthz`   | JSON status: items loaded, last fetch, last error                |

Fairlee Focus is a GOGov white-label app. Its notifications come from GOGov's public API
(`api.govoutreach.com`), and the town is picked by its GOGov site name (`fairleetownvt`), so this
add-on works for any GOGov town app by changing `site`.

## Using it in Home Assistant

Add the built-in **Feedreader** integration (Settings → Devices & services → Add integration →
Feedreader) with one of these URLs:

- `http://<add-on hostname>:8099/rss.xml`: the hostname is shown on this add-on's Info page.
  This works even if you remove the port mapping below.
- `http://homeassistant.local:8099/rss.xml`: uses the port published on your network.

Feedreader creates an event entity and fires a `feedreader` event for each new notification, so you
can drive automations from it, for example to send a phone notification:

```yaml
triggers:
  - trigger: event
    event_type: feedreader
    event_data:
      feed_url: http://homeassistant.local:8099/rss.xml
actions:
  - action: notify.notify
    data:
      title: "{{ trigger.event.data.title }}"
      message: "{{ trigger.event.data.summary }}"
```

Any other feed reader on your network can subscribe to the same URLs.

## Options

| Option            | Default                           | Description                                                                                                                                                                                        |
| ----------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site`            | `fairleetownvt`                   | GOGov site name of the town.                                                                                                                                                                       |
| `feed_title`      | `Fairlee Focus notifications`     | Title of the feeds.                                                                                                                                                                                |
| `refresh_minutes` | `15`                              | How often to poll GOGov (5–1440).                                                                                                                                                                  |
| `max_items`       | `50`                              | How many of the newest notifications to include (1–500).                                                                                                                                           |
| `public_url`      | `http://homeassistant.local:8099` | Base URL the feeds are reached at. Used for the feeds' self-links and the URLs printed in the log. Change it if your Home Assistant uses another hostname or IP; clear it to leave self-links out. |

## Network

Port `8099/tcp` is published on the host so other devices can read the feeds. Clear it in the
Network section to keep them reachable only from inside Home Assistant. The feeds contain only what
the town already publishes in the app.

## Caveats

- GOGov's API is undocumented and may change without notice. If it does, the add-on keeps serving
  the last notifications it fetched, logs the error and reports it at `/healthz`.
- Notifications have no public web page of their own, so item links point to the town's GOGov
  portal.
