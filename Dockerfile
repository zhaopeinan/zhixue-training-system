# syntax=docker/dockerfile:1.7

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000 --fetch-timeout=600000

FROM deps AS build
WORKDIR /app
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# The migration command (drizzle-kit) needs the schema, shared contracts and
# tsconfig paths. The application itself runs from the bundled dist/boot.js.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/tsconfig.json /app/tsconfig.app.json /app/tsconfig.node.json /app/tsconfig.server.json ./
COPY --from=build /app/drizzle.config.ts ./
COPY --from=build /app/db ./db
COPY --from=build /app/contracts ./contracts
# db/seed.ts imports api/queries/connection and api/lib/env at runtime.
COPY --from=build /app/api ./api

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
  && mkdir -p /data/storage

EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["npm", "start"]
