# Docker 本地运行指南

## 先决条件
- Docker Engine 24+
- docker compose v2
- 推荐提前执行一次 `pnpm install`，减少容器启动时的安装时间。

## 启动步骤
```bash
docker compose up --build
```

启动后服务端口：
- Next.js 前端（web）：http://localhost:3000
- NestJS API：http://localhost:4000
- MongoDB：mongodb://root:example@localhost:27020/?authSource=admin

容器会自动执行 `pnpm install` 并启动 `nx serve`，支持热更新。

## 环境变量说明
- API 容器默认将 `MONGODB_URI` 指向组合内的 Mongo 服务，并提供示例密钥与 Cookie 密钥。
- 如需自定义，可在 `docker-compose.yml` 中调整，或创建 `.env.docker` 并通过 `env_file` 注入。

## 停止与清理
```bash
docker compose down
# 如需清理数据库数据
# docker compose down --volumes
```

## 注意事项
- `keys/master-key.bin` 会在首次运行时生成随机 96 字节本地密钥。
- 若需生产环境构建，请根据部署环境补充 `nx build` 产物及更严格的环境配置。
