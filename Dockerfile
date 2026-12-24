FROM node:22-bookworm-slim AS frontend
WORKDIR /workspace/frontend-v2
COPY frontend-v2/package.json frontend-v2/package-lock.json ./
RUN npm ci
COPY frontend-v2/ ./
RUN YUGUANJIA_WEB_BUILD=1 npm run build

FROM rust:1.90-bookworm AS backend
WORKDIR /workspace
ARG YUGUANJIA_GIT_SHA=unknown
ENV YUGUANJIA_GIT_SHA=${YUGUANJIA_GIT_SHA}
ENV LICENSE_PUBKEY_HEX=1a40f7c1a059652a1025a54d5397c717bfed94e4e494392537ba1f00e035ffcd
COPY . ./
COPY --from=frontend /workspace/static ./static
RUN cargo build --locked --release --bin xianyu-rust-backend-full

FROM debian:bookworm-slim AS runtime
ARG YUGUANJIA_GIT_SHA=unknown
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data /app/static \
    && chown -R 65532:65532 /data

COPY --from=backend --chown=65532:65532 /workspace/target/release/xianyu-rust-backend-full /usr/local/bin/xianyu-server
COPY --from=backend --chown=65532:65532 /workspace/static /app/static

ENV APP_BIND_ADDR=0.0.0.0:3000 \
    APP_ALLOW_PUBLIC_BIND=true \
    APP_DATA_DIR=/data \
    FRONTEND_STATIC_DIR=/app/static \
    YUGUANJIA_GIT_SHA=${YUGUANJIA_GIT_SHA}

WORKDIR /app
USER 65532:65532
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl --fail --silent http://127.0.0.1:3000/health || exit 1

ENTRYPOINT ["/usr/local/bin/xianyu-server"]
