# EdumID backend — Railway Docker build (deterministic; bypasses Nixpacks lockfile quirks).
# DevDependencies (nest, typescript, node-pg-migrate, argon2 native build) need
# NODE_ENV=development + build tools. --no-frozen-lockfile: lockfile was generated
# by a different pnpm version; resolve at build time.
# Migrations are vendored into ./migrations_chain (copy of 04_DATABASE/migrations).
# Migrations run over DIRECT (non-pooled) Neon connection, app starts on POOLED.

FROM node:20-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY migrations_chain ./migrations_chain
RUN NODE_ENV=development pnpm install --no-frozen-lockfile
COPY . .
RUN NODE_ENV=development pnpm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
RUN npm install -g pnpm@9.15.9
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/migrations_chain ./migrations_chain
COPY shared_catalog.js ./shared_catalog.js
ENV EDUMID_CATALOG_PATH=/app/shared_catalog.js
EXPOSE 3000
CMD ["sh","-c","DATABASE_URL=\"$DATABASE_URL_UNPOOLED\" pnpm exec node-pg-migrate -m ./migrations_chain up && pnpm run start:prod"]
