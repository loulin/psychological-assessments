# Tasks: 微信公众号免密会话认证

**分支**: `002-openid-session-openid`  
**依据**: specs/002-openid-session-openid/spec.md、plan.md、research.md、data-model.md、contracts/、quickstart.md

## 阶段 3.1：基础搭建
- [X] T001 更新 `package.json` 增加 `fast-xml-parser`（解析 WeChat XML 消息）并运行 `pnpm install` 同步 `pnpm-lock.yaml`，为事件回调提供解析能力。
- [X] T002 扩充配置：在 `packages/config/src/env.schema.ts`、`.env.example` 与 `docs/runbook/assessments-mvp.md` 增加 `WECHAT_MESSAGE_TOKEN`、`WECHAT_ENCODING_AES_KEY`、`WECHAT_SESSION_REDIRECT_BASE` 环境项，保证本地与生产均可校验签名与跳转。
- [X] T003 在 `apps/api/test/fixtures/` 创建 `wechat-subscribe-event.xml`、`wechat-keyword-event.xml`、`wechat-session-token.json`，提供脱敏样本给契约与端到端测试使用。

## 阶段 3.2：合规与安全防护
- [X] T004 在 `apps/api/src/modules/wechat-session/templates/message-templates.ts` 定义官方账号回复模板（关注引导、链接发放、频率提示、错误指引），确保文案不泄露 openid 与敏感信息。
- [X] T005 新建 `apps/api/src/modules/wechat-session/policies/session-privacy.policy.ts` 并更新 `apps/api/src/telemetry/events.logger.ts`，集中处理 openid 脱敏、审计字段白名单与降级日志策略。

## 阶段 3.3：测试优先 (TDD)
- [ ] T006 [P] 在 `apps/api/test/contract/wechat-official-account-events.post.spec.ts` 编写契约测试覆盖订阅与关键字消息（依据 `contracts/wechat-session.yaml`）。
- [ ] T007 [P] 在 `apps/api/test/contract/wechat-session-consume.post.spec.ts` 编写契约测试校验 `POST /wechat/session/consume` 成功、重复、过期、锁定返回。
- [ ] T008 [P] 在 `apps/api/test/contract/wechat-session-status.get.spec.ts` 编写契约测试覆盖 `GET /wechat/session/status` 的缓存命中与缺失情形。
- [ ] T009 [P] 在 `tests/e2e/wechat-session-first-run.spec.ts` 使用 Playwright 复现 Quickstart 首次验证场景（关注→关键字→跳转）。
- [ ] T010 [P] 在 `tests/e2e/wechat-session-cache-reuse.spec.ts` 编写缓存复用场景，验证 30 天内重访直接进入量表。
- [ ] T011 [P] 在 `tests/e2e/wechat-session-forward-invalid.spec.ts` 覆盖链接转发被拒绝流程，断言前端提示自助触发。
- [ ] T012 [P] 在 `tests/e2e/wechat-session-expired.spec.ts` 编排 10 分钟过期后重新触发的验证路径。
- [ ] T013 [P] 在 `tests/e2e/wechat-session-locked.spec.ts` 模拟人工锁定 openid 后的 423 告警链路。

## 阶段 3.4：核心实现
- [ ] T014 扩展 `prisma/schema.prisma` 定义 `VerificationToken`、`IdentityCache`、`VerificationAudit` 模型及 TTL 索引，并运行 `pnpm prisma generate`。
- [ ] T015 [P] 在 `apps/api/src/modules/wechat-session/entities/verification-token.entity.ts` 创建 Zod 实体验证与 Prisma 类型映射。
- [ ] T016 [P] 在 `apps/api/src/modules/wechat-session/entities/identity-cache.entity.ts` 创建缓存实体定义与辅助校验函数。
- [ ] T017 [P] 在 `apps/api/src/modules/wechat-session/entities/verification-audit.entity.ts` 创建审计实体与事件枚举。
- [ ] T018 [P] 在 `apps/api/src/modules/wechat-session/repositories/verification-token.repository.ts` 实现 token 读写、并发消费与 TTL 约束。
- [ ] T019 [P] 在 `apps/api/src/modules/wechat-session/repositories/identity-cache.repository.ts` 实现缓存查询、刷新与撤销接口。
- [ ] T020 [P] 在 `apps/api/src/modules/wechat-session/repositories/verification-audit.repository.ts` 实现审计写入、降级日志策略。
- [ ] T021 在 `apps/api/src/modules/wechat-session/services/wechat-signature.service.ts` 校验签名与 AES 解密，复用 `WECHAT_MESSAGE_TOKEN`、`WECHAT_ENCODING_AES_KEY`。
- [ ] T022 在 `apps/api/src/modules/wechat-session/services/verification-link.service.ts` 生成一次性 token、拼接跳转 URL，并触发审计事件。
- [ ] T023 在 `apps/api/src/modules/wechat-session/services/session-consume.service.ts` 消费 token、刷新缓存并封装响应 DTO。
- [ ] T024 在 `apps/api/src/modules/wechat-session/services/session-status.service.ts` 根据 token 查询缓存命中、过期与撤销状态。
- [ ] T025 在 `apps/api/src/modules/wechat-session/services/official-account-events.service.ts` 处理订阅/关键字消息：调用签名校验、频率控制、回复模板。
- [ ] T026 在 `apps/api/src/modules/wechat-session/controllers/official-account.controller.ts` 实现 `POST /wechat/official-account/events` 控制器（含 XML 请求解析、文本响应）。
- [ ] T027 在 `apps/api/src/modules/wechat-session/controllers/session-consume.controller.ts` 实现 `POST /wechat/session/consume` 控制器与 DTO 验证。
- [ ] T028 在 `apps/api/src/modules/wechat-session/controllers/session-status.controller.ts` 实现 `GET /wechat/session/status` 查询接口。
- [ ] T029 在 `apps/api/src/modules/wechat-session/wechat-session.module.ts` 注入所有服务/仓储并更新 `apps/api/src/app.module.ts` 注册模块。
- [ ] T030 在 `apps/api/src/main.ts` 配置 XML body 解析与异常映射，确保 WeChat 回调能被 Nest 正确消费。
- [ ] T031 [P] 在 `apps/web/lib/api/wechat-session.ts` 编写前端 API 客户端封装（consume/status 调用与错误映射）。
- [ ] T032 在 `apps/web/app/wechat/session/page.tsx` 创建验证页：调用 consume 接口、展示 loading/错误态、成功后根据响应跳转量表。
- [ ] T033 更新 `apps/web/app/(assessment)/page.tsx` 与相关路由钩子，识别缓存命中后跳过重复 consent，保持危机提示与可访问性。

## 阶段 3.5：集成与可观测性
- [ ] T034 在 `apps/api/src/modules/wechat-session/indexes/ensure-indexes.provider.ts` 创建 TTL 索引初始化逻辑并在模块中注册，确保启动时检查索引。
- [ ] T035 扩展 `apps/api/src/jobs/cleanup-expired-data.job.ts`，加入过期 token / cache 清理与审计记录。
- [ ] T036 更新 `apps/api/src/telemetry/events.logger.ts` 与 `apps/api/src/telemetry/metrics.module.ts`，新增生成率、首开成功率、重试率、错误率指标上报。
- [ ] T037 在 `tests/e2e/wechat-session-observability.spec.ts` 验证结构化日志与指标事件是否随流程产生。

## 阶段 3.6：收尾与验证
- [ ] T038 [P] 在 `apps/api/src/modules/wechat-session/services/__tests__/verification-link.service.spec.ts` 补充单位测试覆盖并发、过期、审计分支。
- [ ] T039 [P] 在 `apps/api/src/modules/wechat-session/services/__tests__/official-account-events.service.spec.ts` 覆盖关键字、关注、限流、异常降级分支。
- [ ] T040 [P] 在 `tests/perf/wechat-session.bench.ts` 编写性能基准，验证 1k 次令牌生成/消费在 SLA 内完成。
- [ ] T041 [P] 更新 `specs/002-openid-session-openid/quickstart.md` 并新增 `docs/runbook/wechat-session.md`，记录本地联调、ngrok 配置、锁定回滚步骤。

## 依赖关系
- T001-T005 完成后才能开始测试编写，确保依赖与合规基线就绪。
- 所有测试任务 T006-T013 必须先行完成并验证失败状态，再进入核心实现。
- T014 先于实体/仓储任务 T015-T020；这些仓储完成后方可实现服务 T021-T025。
- 控制器与模块任务 T026-T030 依赖对应服务已经就绪。
- 前端实现 T031-T033 需要后端接口稳定（T021-T029）。
- 集成与可观测性任务 T034-T037 依赖核心流程完成并可运行。
- 收尾任务 T038-T041 最后执行，用于补充测试、性能与文档。

## 并行执行示例
```bash
task-agent run T006 T007 T008 T009  # 并行编写契约测试与首个端到端场景

task-agent run T015 T016 T017 T018  # 并行实现实体与仓储（不同文件）

task-agent run T038 T039 T040 T041  # 收尾阶段单元/性能测试与文档并行推进
```
