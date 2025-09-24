# psychological-assessments Development Guidelines

Auto-generated from feature plans. Last updated: 2025-09-23

## Active Technologies
- TypeScript 5.x；Next.js 14 (App Router) H5 前端 + React 18
- NestJS 10（REST API、调度、命令）
- MongoDB Atlas（客户端字段级加密 via mongodb-client-encryption）
- Shared packages: scoring (YAML 配置 → 纯函数)、ui (WeUI + Tailwind)、config (Zod schema)
- TypeScript 5.x（NestJS 10 + Next.js 14） + NestJS 消息处理模块、WeChat 官方账号回调、Next.js App Router、mongodb-client-encryption (002-openid-session-openid)
- MongoDB Atlas（字段级加密集合，用于令牌与缓存） (002-openid-session-openid)

## Project Structure
```
apps/
├── web/      # 微信 H5 前端（Next.js）
├── api/      # NestJS 服务、导出脚本、调度任务
└── docs/     # 预留运营页面

packages/
├── scoring/
├── ui/
└── config/

scripts/
├── export_submissions.ts
├── cleanup_expired_data.ts
└── bootstrap_instruments.ts
```

## Commands
- `pnpm install` 安装依赖
- `pnpm nx serve web` / `pnpm nx serve api` 启动前后端
- `pnpm vitest run` 前端与共享包单测
- `pnpm nx run api:test` NestJS 单元/集成测试
- `pnpm playwright test` 关键 H5 流程
- `pnpm ts-node scripts/export_submissions.ts --dry-run` 导出脚本演练

## Code Style
- TypeScript + ESLint + Prettier（遵循 Next.js/NestJS 推荐规则）
- CSS 使用 Tailwind + WeUI，保持 WCAG 2.2 AA 可访问性

## Recent Changes
- 002-openid-session-openid: Added TypeScript 5.x（NestJS 10 + Next.js 14） + NestJS 消息处理模块、WeChat 官方账号回调、Next.js App Router、mongodb-client-encryption
- 002-openid-session-openid: Added [if applicable, e.g., PostgreSQL, CoreData, files or N/A]
- 001-web-sas-sds: 切换技术栈至 Next.js + NestJS + MongoDB (FLE)，新增 scoring 共用包与脚本清单

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
