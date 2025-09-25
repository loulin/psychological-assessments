# 生产部署清单（Docker + Nginx）

本文描述在单机环境使用 Docker Compose、本地构建镜像和宿主 Nginx 反向代理部署心理测评平台的步骤。域名、密钥等敏感信息可按需替换为实际值。

---

## 1. 发布概览
- 服务组成：NestJS API（`apps/api`）、Next.js H5（`apps/web`）、MongoDB（Docker 容器副本集，支持字段级加密）、Prometheus 指标端点。
- 构建方式：在目标服务器或发布机本地执行 `docker build`，不依赖远程镜像仓库。
- 运行方式：`docker-compose.prod.yml`（同目录）负责编排 Mongo、API、Web 三个服务；Nginx 运行在宿主机，由 `certbot --nginx` 自动配置 HTTPS。API 对外监听 5010 端口，Web 对外监听 5012 端口，域名：`assessments.ourdrs.com`。
- 外部依赖：微信公众号服务器配置/网页授权、MongoDB FLE 主密钥、服务器公网 IP 白名单。

---

## 2. 发布前准备清单
- [ ] 服务器满足：CPU ≥ 2c，内存 ≥ 4GB，磁盘 ≥ 40GB；操作系统建议 Debian/Ubuntu 22.04。
- [ ] 安装 Docker Engine ≥ 24、docker compose v2，并启用 cgroup v2。
- [ ] 安装 Nginx，确保 80 端口可用于 certbot 自动签发/续期证书。
- [ ] 将访问域名 `assessments.ourdrs.com` 的 DNS 记录指向该服务器公网 IP。
- [ ] 预生成 96 字节 Mongo FLE 主密钥（见下文）。
- [ ] 准备本地构建环境：Node.js 20 + pnpm 10.12.4，或直接在服务器执行构建命令。
- [ ] 微信公众平台操作：
  - 服务器地址：`https://assessments.ourdrs.com/api/v1/wechat/official-account/events`
  - 网页授权域名：`assessments.ourdrs.com`
  - 与环境变量保持一致的 `WECHAT_MESSAGE_TOKEN`、`WECHAT_ENCODING_AES_KEY`
  - 将服务器公网 IP 加入白名单

---

## 3. 密钥与环境变量
### 3.1 本地主密钥
```bash
mkdir -p ./secrets
head -c 96 /dev/urandom > ./secrets/master-key.bin
chmod 600 ./secrets/master-key.bin
```
> API 服务通过 `ENCRYPTION_KEY_PATH` 引用该文件；在 Compose 中以只读方式挂载到 `/app/keys/master-key.bin`。

### 3.2 API 环境变量模板（`env/api.prod.env`）
> 校验规则参考 `packages/config/src/env.schema.ts`。
```dotenv
NODE_ENV=production
API_PORT=5010
EXPORT_OPERATOR=prod-operator
MONGODB_URI=mongodb://mongo:27017/assessments?replicaSet=rs0
MONGODB_KEY_VAULT_NAMESPACE=assessments.__keyVault
ENCRYPTION_KEY_PATH=/app/keys/master-key.bin
OPENID_HMAC_SECRET=<至少32位随机字符串>
SESSION_COOKIE_SECRET=<至少32位随机字符串>
MONGODB_FLE_DISABLED=false
WECHAT_APP_ID=<微信AppId>
WECHAT_APP_SECRET=<微信AppSecret>
WECHAT_OAUTH_REDIRECT_URI=https://assessments.ourdrs.com/wechat/callback
WECHAT_MESSAGE_TOKEN=<微信消息Token>
WECHAT_ENCODING_AES_KEY=<43位Base64字符串>
WECHAT_SESSION_REDIRECT_BASE=https://assessments.ourdrs.com/wechat/session
NEXT_PUBLIC_API_BASE_URL=https://assessments.ourdrs.com/api/v1
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com
NEXT_PUBLIC_CRISIS_HOTLINE=https://www.example.org/crisis
CORS_ALLOWED_ORIGINS=https://assessments.ourdrs.com
```

### 3.3 Web 环境变量（Compose 内覆盖）
```dotenv
NEXT_PUBLIC_API_BASE_URL=https://assessments.ourdrs.com/api/v1
NEXT_PUBLIC_API_BROWSER_BASE_URL=https://assessments.ourdrs.com/api/v1
INTERNAL_API_BASE_URL=http://api:5010/api/v1
NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com
NEXT_PUBLIC_CRISIS_HOTLINE=https://www.example.org/crisis
PORT=5012
```

---

## 4. 构建与发布流程
### 4.1 代码与测试
```bash
pnpm install --frozen-lockfile
pnpm prisma generate
pnpm vitest run
pnpm nx run api:test
pnpm playwright test
```
> 构建前确保核心测试通过。

### 4.2 本地构建镜像
```bash
# API
docker buildx build \
  -f apps/api/Dockerfile \
  -t psych-api:<TAG> \
  --platform linux/amd64 \
  .

# Web
docker buildx build \
  -f apps/web/Dockerfile \
  -t psych-web:<TAG> \
  --platform linux/amd64 \
  .
```
> `TAG` 建议使用日期+提交号，例如 `2025-10-01_sha`。若直接在服务器构建，也可进入仓库后运行上述命令。

### 4.3 启动服务
```bash
docker compose -f docker-compose.prod.yml build
API_IMAGE_TAG=prod WEB_IMAGE_TAG=prod docker compose -f docker-compose.prod.yml up -d
```
> 若镜像已构建，可跳过 `build`；如使用自定义标签，请将 `API_IMAGE_TAG`、`WEB_IMAGE_TAG` 替换为实际值。

---

## 5. Nginx 配置（HTTP 单域名）
在宿主 `/etc/nginx/conf.d/psych.conf` 写入：
```nginx
server {
  listen 80;
  server_name assessments.ourdrs.com;

  client_max_body_size 2m;

  location /api/ {
    proxy_pass http://127.0.0.1:5010;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto http;
  }

  location / {
    proxy_pass http://127.0.0.1:5012;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto http;
  }
}
```
- 部署后执行 `certbot --nginx -d assessments.ourdrs.com`，certbot 会自动补充 HTTPS 配置与 301 跳转，可视情况启用 HSTS、OCSP Stapling 等安全增强。
- 若将 Nginx 以容器形式运行，需把 `proxy_pass` 地址改为 `http://web:5012`、`http://api:5010` 并将容器加入 `app` 网络。

---

## 6. 部署后验证
- [ ] `curl -f https://assessments.ourdrs.com/api/v1/metrics` 返回 Prometheus 指标（`apps/api/src/telemetry/metrics.controller.ts`）。
- [ ] `curl -I https://assessments.ourdrs.com/` 正常返回 200/304，静态资源加载无误。
- [ ] 微信服务器配置点击“提交”返回 `success`。
- [ ] 使用测试账号完成 OAuth -> `/wechat/session`，确认写入 `wx_openid_token` Cookie（`apps/web/app/wechat/callback/route.ts`）。
- [ ] `pnpm ts-node scripts/bootstrap_instruments.ts` 成功同步量表（需设置 `MONGODB_URI`）。
- [ ] 检查 MongoDB：`assessments.__keyVault` 中存在加密数据密钥，`participant_profile.openid` 为二进制加密字段。
- [ ] 查看 API 容器日志，确认 `CleanupExpiredDataJob` 按计划运行（`apps/api/src/jobs/cleanup-expired-data.job.ts`）。

---

## 7. 运维与回滚
- [ ] 回滚：指定旧 `TAG`，执行 `docker compose build --no-cache api web` 或直接替换镜像后 `docker compose up -d`。
- [ ] 定期运行 `docker image prune`、`docker volume prune`（确认不会删除在用资源）。
- [ ] 每季度轮换 `OPENID_HMAC_SECRET`、`SESSION_COOKIE_SECRET` 并重启 API 服务。
- [ ] 证书续期：检查 `certbot renew` 定时任务输出，确保证书有效。
- [ ] 监控指标：将 `https://assessments.ourdrs.com/api/v1/metrics` 接入 Prometheus/Alertmanager。

---

## 8. 相关文档
- 开发环境 Docker 使用说明：`docs/dev/docker.md`
- 微信会话流程详解：`docs/runbook/wechat-session.md`
- 数据导出预演脚本：`scripts/export_submissions.ts --dry-run`
