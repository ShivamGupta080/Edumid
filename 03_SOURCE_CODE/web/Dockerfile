# Railway (Docker) build/start config for the EdumID web console (Next.js 14).
#
# BACKEND_URL is read at RUNTIME by the proxy (src/app/api/[...path]/route.ts).
# Set it as a Railway env var to the live backend origin, e.g.
#   BACKEND_URL=https://edumid-production.up.railway.app
# The proxy forwards /api/<path> to ${BACKEND_URL}/api/<path> (same-origin, so no CORS).
#
# Build: pnpm install (devDeps kept) -> next build. Run: next start on ${PORT}.
FROM node:20-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@9.15.9
COPY package.json pnpm-lock.yaml ./
RUN NODE_ENV=development pnpm install --no-frozen-lockfile
COPY . .
# next build defaults to NODE_ENV=production. Building with NODE_ENV=development
# mixes dev/prod runtimes and fails prerender (useContext null / <Html> outside _document).
RUN pnpm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
RUN npm install -g pnpm@9.15.9
COPY --from=build /app/.next ./.next
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.js ./next.config.js
EXPOSE 3000
CMD ["sh", "-c", "pnpm exec next start -p ${PORT:-3000}"]
