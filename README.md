# My Addon Repo

A Home Assistant add-on repository maintained for personal use.

## Add-ons

| Add-on | Description |
| --- | --- |
| [PostgreSQL](postgres/README.md) | PostgreSQL database server, upgraded to the latest stable major version. |
| [Fairlee drive-in movies](fairlee_drive_in/CHANGELOG.md) | Publishes what's showing at the Fairlee, VT drive-in to Home Assistant over MQTT. |
| [Fairlee Focus notifications feed](fairlee_focus_feed/DOCS.md) | Republishes the Fairlee Focus app's notifications as RSS, Atom and JSON feeds. |

### PostgreSQL

This is a fork of the original `matt-FFFFFF/hassio-addon-repository`, which was archived after its PostgreSQL add-on fell behind (stuck on PostgreSQL 12, while Home Assistant requires PostgreSQL 15+). PostgreSQL has been upgraded to the latest stable major version, with an automatic, non-destructive in-place upgrade path from existing 12.x data. See [postgres/README.md](postgres/README.md) for details.

### Fairlee drive-in movies

Previously published from its own repository, [bolencki13/fairlee-drive-in-mqtt-addon](https://github.com/bolencki13/fairlee-drive-in-mqtt-addon), and merged in here (with its history) so every add-on installs from one repository. It needs an MQTT broker: either the one configured in Home Assistant (e.g. the Mosquitto add-on) or one set in the add-on options.

### Fairlee Focus notifications feed

Polls the public GOGov API behind the Fairlee Focus app and serves the town's notifications as RSS 2.0, Atom 1.0 and JSON Feed 1.1 on port 8099, for Home Assistant's built-in Feedreader integration or any other feed reader. See [fairlee_focus_feed/DOCS.md](fairlee_focus_feed/DOCS.md).

## Adding this repository to Home Assistant

Add `https://github.com/bolencki13/hassio-addon-repository` as an add-on repository in the Home Assistant Supervisor add-on store.
