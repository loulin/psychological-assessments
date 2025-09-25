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
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . ./
RUN pnpm exec prisma generate
RUN pnpm exec tsc --project packages/config/tsconfig.json
RUN pnpm exec tsc --project packages/scoring/tsconfig.json
RUN pnpm exec nx build api --configuration=production

FROM node:20-bookworm-slim AS runtime
ENV http_proxy=
ENV https_proxy=
ENV HTTP_PROXY=
ENV HTTPS_PROXY=
ENV all_proxy=
ENV ALL_PROXY=
ENV NODE_ENV=production
WORKDIR /app
RUN sed -i 's/deb.debian.org/mirrors.ustc.edu.cn/g' /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates libssl3 libsasl2-2 libkrb5-3 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /workspace/dist/apps/api ./dist
COPY --from=build /workspace/dist/packages/config ./dist/packages/config
COPY --from=build /workspace/dist/packages/scoring ./dist/packages/scoring
COPY --from=deps /workspace/node_modules ./node_modules
COPY package.json ./
COPY prisma prisma
RUN npx prisma generate
COPY packages packages
RUN node -e "const fs=require('fs');const path=require('path');const update=(pkgPath,mainPath)=>{const abs=path.join('/app',pkgPath);const pkg=JSON.parse(fs.readFileSync(abs,'utf8'));pkg.main=mainPath;fs.writeFileSync(abs,JSON.stringify(pkg,null,2));};update('packages/config/package.json','../../../dist/packages/config/index.js');update('packages/scoring/package.json','../../../dist/packages/scoring/index.js');"
EXPOSE 5010
CMD ["node", "dist/workspace/apps/api/src/main.js"]
