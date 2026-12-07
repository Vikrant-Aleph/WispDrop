FROM alpine:3.22.8

WORKDIR /home/node/app

# Distribution metadata: the image is GPL-3.0-only and points at its source.
# Keep LICENSE, THIRD-PARTY-NOTICES.md and licenses/ in the build context
# (see .dockerignore).
LABEL org.opencontainers.image.licenses="GPL-3.0-only" \
      org.opencontainers.image.source="https://github.com/Vikrant-Aleph/WispDrop"

COPY package*.json ./

RUN apk add --no-cache nodejs npm
RUN NODE_ENV="production" npm ci --omit=dev

# Directories and files excluded via .dockerignore
COPY . .

# environment settings
ENV NODE_ENV="production"

# v1.11.5-beta.2 test image only. Leave the regular image and Node defaults unchanged.
ENV RTC_CONFIG=/home/node/app/rtc_config.beta.json
ENV WS_FALLBACK=false

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:3000 || exit 1

ENTRYPOINT ["npm", "start"]