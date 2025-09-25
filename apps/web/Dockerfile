FROM node:20-bookworm-slim AS base
ENV http_proxy=
ENV https_proxy=
ENV HTTP_PROXY=
ENV HTTPS_PROXY=
ENV all_proxy=
ENV ALL_PROXY=
WORKDIR /workspace
COPY .npmrc ./
RUN npm config delete proxy && npm config delete https-proxy && npm config delete http-proxy || true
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
ENV http_proxy=
ENV https_proxy=
ENV HTTP_PROXY=
ENV HTTPS_PROXY=
ENV all_proxy=
ENV ALL_PROXY=
ENV NODE_ENV=production
ENV PORT=5012
WORKDIR /app
COPY --from=build /workspace/apps/web/.next/standalone ./
COPY --from=build /workspace/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /workspace/apps/web/public ./apps/web/public
COPY --from=build /workspace/packages/scoring/config ./packages/scoring/config
EXPOSE 5012
CMD ["node", "apps/web/server.js"]
