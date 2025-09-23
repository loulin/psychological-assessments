# Research Notes: 微信心理量表测评平台

## WeChat 静默登录与用户识别
- **Decision**: 继续使用微信公众号网页授权 `sns/oauth2/access_token` 静默模式 (`scope=snsapi_base`)；Next.js 前端仅负责拉起授权并携带 code 到 NestJS API，后端交换 token 与 OpenID。
- **Rationale**: 静默授权避免额外弹窗，提升完成率；将 OpenID 交换逻辑放在后端便于密钥保护并集中审计。
- **Alternatives considered**: `snsapi_userinfo` 可获取更多资料但违背数据最小化；第三方聚合登录增加额外依赖与合规风险。

## 前后端技术栈
- **Decision**: 前端选用 Next.js 14（App Router + Server Actions），内嵌在微信 H5；后端使用 NestJS 10，拆分 API、导出脚本、清理任务，复用 TypeScript 语言栈。
- **Rationale**: Next.js 原生支持 React 组件与 SEO；App Router 更易实现服务器渲染和渐进增强；NestJS 拥有成熟的依赖注入、任务调度、测试生态。
- **Alternatives considered**: 统一使用 Next.js API Routes 处理全部业务，但长时间运行的导出脚本和调度任务在无状态环境下不稳定；保留 Python FastAPI 需跨语言维护评分模块不利于 MVP。

## 数据库与敏感信息保护
- **Decision**: 采用 MongoDB Atlas，共用 `mongodb-client-encryption` 在 NestJS 层实现字段级加密（OpenID、用户档案）；额外存储 OpenID 的 HMAC-SHA256 作为查重索引。
- **Rationale**: Mongo 文档结构与量表答案 JSON 匹配；Atlas 提供托管服务与 FLE 支持，减少自管成本；哈希索引满足快速判断重复且不暴露明文。
- **Alternatives considered**: 纯哈希代替加密不满足宪章“静态加密”要求；PostgreSQL + pgcrypto 方案已验证但与用户期望（Mongo）不符且需要额外 ORM 适配；自建加密实现增加错误风险。

## 评分模块设计
- **Decision**: 在 `packages/scoring` 内提供配置驱动的纯函数（SAS/SDS/SCL-90）；配置通过 YAML/JSON 描述题目、反向项、维度、阈值，导出 TypeScript 类型校验。
- **Rationale**: 共享包可在 NestJS API、导出脚本、未来数据分析工作流中复用；TypeScript 类型提升开发体验；配置驱动便于后续扩展其他量表。
- **Alternatives considered**: 将计分逻辑写在 Mongo pipeline 中可减少一层调用，但测试与版本化困难；第三方计分 SaaS 引入数据外发风险。

## 数据保留与清理
- **Decision**: 由 NestJS `@nestjs/schedule`（基于 cron）每日执行清理任务，删除 30 天前的 `AssessmentSubmission`/`ScoreReport` 文档及导出文件，记录操作到 `ExportAuditLog`。
- **Rationale**: 统一调度点易于运维；NestJS TaskScheduler 可直接复用应用配置与依赖；生成审计记录满足合规追踪。
- **Alternatives considered**: Atlas TTL 索引无法保留审计信息；手工清理违背合规自动化要求；借助外部 ETL 服务增加成本。

## MVP 导出脚本
- **Decision**: 使用 NestJS Command（或单独 Node 脚本）实现 `scripts/export_submissions.ts`，参数化时间范围、输出路径、格式，并写入 `ExportAuditLog`。
- **Rationale**: 与应用共享依赖与评分模块；TypeScript CLI 易集成 jest 测试；可直接在受控服务器或 GitHub Actions（手动触发）执行。
- **Alternatives considered**: 提供后台下载界面需额外开发权限系统；直接查询数据库缺乏评分复用与审计能力。

## 前端无障碍与危机干预
- **Decision**: 使用 Next.js + Tailwind + WeUI 组件，提供字体切换、深色模式、危机干预浮层；关键操作按钮增加 `aria-label` 与键盘导航提示。
- **Rationale**: Tailwind/WeUI 组合开发效率高，便于适配微信 WebView；遵循无障碍要求以满足宪章；危机浮层与热线信息提升安全性。
- **Alternatives considered**: 纯自定义样式需要更多时间；延后无障碍支持违反宪章“Participant Safety & Accessibility”。

## 测试与质量
- **Decision**: 使用 Vitest 覆盖 Next.js 组件；Jest 覆盖 NestJS 服务与评分模块；Playwright 记录 H5 流程；schemathesis 或 Pactum 驱动 OpenAPI 契约测试；在上线前运行 Cronbach α smoke 测试脚本。
- **Rationale**: TypeScript 生态成熟，工具链兼容；自动化测试满足宪章“Continuous Validation & Quality Gates”。
- **Alternatives considered**: 仅依靠手工回归无法满足门槛；使用 Cypress 替代 Playwright 可行但对微信 H5 调试体验较差。

## 未决行动项
- 收集评分算法原文 PDF，上传至内部知识库供临床审核。
- 与运维确认 NestJS 服务出口 IP，配置到微信服务器白名单。
- 评估 MongoDB Atlas FLE 所需 KMS 集成（可先使用本地主密钥，之后迁移至云 KMS）。
