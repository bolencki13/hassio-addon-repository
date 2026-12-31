#!/usr/bin/with-contenv bashio
# shellcheck shell=bash

cd /app || bashio::exit.nok "Missing /app"

GOGOV_SITE=$(bashio::config 'site')
FEED_TITLE=$(bashio::config 'feed_title' '')
REFRESH_MINUTES=$(bashio::config 'refresh_minutes')
MAX_ITEMS=$(bashio::config 'max_items')
PUBLIC_URL=$(bashio::config 'public_url' '')
PORT=8099

export GOGOV_SITE FEED_TITLE REFRESH_MINUTES MAX_ITEMS PUBLIC_URL PORT

bashio::log.info "Publishing notifications for GOGov site '${GOGOV_SITE}'"

# exec so node receives SIGTERM directly
exec node /app/dist/index.js
