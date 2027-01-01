FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
WORKDIR /build/client
COPY client/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY client/ ./
ARG WEB_CONFIG_HASH
# Only public Firebase web identifiers are compiled into the browser bundle.
RUN --mount=type=secret,id=webconfig,target=/build/client/.env.production,required=true npm run build

FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS api
WORKDIR /build/server
COPY server/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY server/ ./
RUN npm run build

FROM node:24-bookworm-slim AS dependencies
WORKDIR /app/server
COPY server/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app/server
ENV NODE_ENV=production HOST=127.0.0.1 PORT=4000 STORAGE_DIR=/app/server/storage
COPY --from=dependencies /app/server/ ./
COPY --from=api /build/server/dist ./dist
COPY --from=web /build/client/dist /app/client/dist
RUN mkdir storage && chown node:node storage
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","dist/index.js"]
