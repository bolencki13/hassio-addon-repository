# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 12/30/2026

### Fixed

- The add-on wouldn't start with the default options ("expected a URL"): an empty `public_url` is now
  accepted, and an invalid one is ignored with a warning in the log.

### Changed

- `public_url` defaults to `http://homeassistant.local:8099`, and the log prints the full feed URLs at
  startup.

## [0.1.0] - 12/30/2026

### Added

- RSS 2.0, Atom 1.0 and JSON Feed 1.1 feeds of the Fairlee Focus (GOGov) app's notifications, served
  on port 8099, with ETag/Last-Modified support.
- Options for the GOGov site, feed title, refresh interval, item count and public URL.
