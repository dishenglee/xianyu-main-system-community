#!/bin/bash
set -euo pipefail

ROOT="${HOME}/yuguanjia-community-docker/source"
STATE_DIR="${HOME}/Library/Application Support/yuguanjia-community"
STATE_FILE="${STATE_DIR}/deployed-sha"
IMAGE="ghcr.io/dishenglee/xianyu-main-system-community"
LOG_DIR="${HOME}/Library/Logs/yuguanjia-community"
LOCK_DIR="${HOME}/.cache/yuguanjia-community-deploy.lock"
PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export PATH
DOCKER_COMPOSE_BIN="/opt/homebrew/bin/docker-compose"
DOCKER_BIN="/opt/homebrew/bin/docker"
FETCH_DOCKER_HOST="unix://${HOME}/.colima/default/docker.sock"
DOCKER_HOST="unix://${HOME}/.colima/yuguanjia/docker.sock"
unset DOCKER_CONTEXT
export DOCKER_HOST

mkdir -p "$LOG_DIR" "${HOME}/.cache"
exec >>"$LOG_DIR/update.log" 2>&1
date '+[%Y-%m-%d %H:%M:%S] updater started'

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  echo 'another update is already running'
  exit 0
fi
trap 'rmdir "$LOCK_DIR" 2>/dev/null || true' EXIT

mkdir -p "$STATE_DIR"
if ! "$DOCKER_BIN" -H "$DOCKER_HOST" volume inspect app_yuguanjia_data >/dev/null 2>&1; then
  echo 'expected yuguanjia Docker profile or app_yuguanjia_data volume is unavailable'
  exit 1
fi
if ! "$DOCKER_BIN" -H "$FETCH_DOCKER_HOST" pull "${IMAGE}:latest"; then
  echo 'could not pull the latest community image from GHCR using the default Colima profile'
  exit 1
fi
TARGET_SHA="$("$DOCKER_BIN" -H "$FETCH_DOCKER_HOST" image inspect "${IMAGE}:latest" --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' 2>/dev/null || true)"
if [[ ! "$TARGET_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'latest community image does not contain a valid source revision label'
  exit 1
fi
CURRENT_SHA="$(cat "$STATE_FILE" 2>/dev/null || true)"
RUNNING_IMAGE_SHA="$("$DOCKER_BIN" -H "$DOCKER_HOST" inspect app-yuguanjia-1 --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' 2>/dev/null || true)"

if [[ "$TARGET_SHA" == "$CURRENT_SHA" ]]; then
  RUNNING_SHA="$(curl --fail --silent --show-error --max-time 3 "http://127.0.0.1:${WEB_PORT:-3000}/runtime" 2>/dev/null \
    | /usr/bin/python3 -c 'import json,sys; print(json.load(sys.stdin).get("git_sha", ""))' 2>/dev/null || true)"
  if [[ "$RUNNING_SHA" == "$TARGET_SHA" ]]; then
    echo "already current: ${TARGET_SHA:0:12}"
    exit 0
  fi
  echo "source is current but runtime is missing or stale; reconciling ${TARGET_SHA:0:12}"
fi

PREVIOUS_SHA="$CURRENT_SHA"
PREVIOUS_TAG="sha-${PREVIOUS_SHA}"
if [[ ! "$PREVIOUS_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  PREVIOUS_SHA="$RUNNING_IMAGE_SHA"
  if [[ "$PREVIOUS_SHA" =~ ^[0-9a-f]{40}$ ]]; then
    PREVIOUS_TAG="sha-${PREVIOUS_SHA}"
  else
    PREVIOUS_IMAGE="$("$DOCKER_BIN" -H "$DOCKER_HOST" inspect app-yuguanjia-1 --format '{{.Config.Image}}' 2>/dev/null || true)"
    PREVIOUS_TAG="rollback-${TARGET_SHA:0:12}"
    if [[ -n "$PREVIOUS_IMAGE" ]]; then
      "$DOCKER_BIN" -H "$DOCKER_HOST" tag "$PREVIOUS_IMAGE" "${IMAGE}:${PREVIOUS_TAG}"
    fi
  fi
fi
if ! "$DOCKER_BIN" -H "$FETCH_DOCKER_HOST" image tag "${IMAGE}:latest" "${IMAGE}:sha-${TARGET_SHA}" \
  || ! "$DOCKER_BIN" -H "$FETCH_DOCKER_HOST" image save "${IMAGE}:sha-${TARGET_SHA}" \
    | "$DOCKER_BIN" -H "$DOCKER_HOST" image load; then
  echo "could not transfer image ${TARGET_SHA:0:12} to the yuguanjia Docker profile"
  exit 1
fi
if [[ ! -f "$ROOT/docker-compose.yml" ]]; then
  echo "compose config is missing at $ROOT/docker-compose.yml"
  exit 1
fi
cd "$ROOT"
export YUGUANJIA_IMAGE_TAG="sha-${TARGET_SHA}"
if ! "$DOCKER_COMPOSE_BIN" -p app -f docker-compose.yml up -d --remove-orphans; then
  echo "container update failed for ${TARGET_SHA:0:12}; rolling back to ${PREVIOUS_TAG}"
  if [[ -n "$PREVIOUS_TAG" ]]; then
    export YUGUANJIA_IMAGE_TAG="$PREVIOUS_TAG"
    "$DOCKER_COMPOSE_BIN" -p app -f docker-compose.yml up -d
  else
    "$DOCKER_COMPOSE_BIN" -p app -f docker-compose.yml down
  fi
  exit 1
fi

for attempt in {1..30}; do
  if curl --fail --silent "http://127.0.0.1:${WEB_PORT:-3000}/health" >/dev/null; then
    RUNNING_SHA="$(curl --fail --silent "http://127.0.0.1:${WEB_PORT:-3000}/runtime" \
      | /usr/bin/python3 -c 'import json,sys; print(json.load(sys.stdin).get("git_sha", ""))' 2>/dev/null || true)"
    if [[ "$RUNNING_SHA" == "$TARGET_SHA" ]]; then
      RUNTIME_VERSION="$(curl --fail --silent "http://127.0.0.1:${WEB_PORT:-3000}/runtime" \
        | /usr/bin/python3 -c 'import json,sys; d=json.load(sys.stdin); print("v{} ({})".format(d.get("version", "unknown"), d.get("git_sha", "unknown")[:12]))')"
      printf '%s\n' "$TARGET_SHA" > "$STATE_FILE"
      echo "deployed ${RUNTIME_VERSION}"
      exit 0
    fi
  fi
  sleep 2
done

echo "health check failed for ${TARGET_SHA:0:12}; restoring ${PREVIOUS_TAG}"
if [[ -n "$PREVIOUS_TAG" ]]; then
  export YUGUANJIA_IMAGE_TAG="$PREVIOUS_TAG"
  "$DOCKER_COMPOSE_BIN" -p app -f docker-compose.yml up -d
else
  "$DOCKER_COMPOSE_BIN" -p app -f docker-compose.yml down
fi
exit 1
