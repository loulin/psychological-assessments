FROM node:20-bookworm-slim AS base
WORKDIR /workspace
COPY .npmrc ./
RUN npm install -g pnpm@10.12.4

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/project.json apps/web/
COPY packages packages
RUN pnpm install --frozen-lockfile

FROM deps AS build
ENV NODE_ENV=production
COPY tsconfig.base.json tsconfig.json ./
COPY packages ./packages
COPY apps/web ./apps/web
# No separate build needed - Next.js will transpile TypeScript source directly
RUN pnpm exec nx build web --configuration=production

FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app
COPY --from=build /workspace/apps/web/.next/standalone ./
COPY --from=build /workspace/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /workspace/apps/web/public ./apps/web/public
COPY --from=build /workspace/packages/scoring/config ./packages/scoring/config
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
