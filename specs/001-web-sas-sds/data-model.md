# Data Model: 微信心理量表测评平台

## Collections Overview

| Collection | Purpose | Notes |
| ---------- | ------- | ----- |
| `participant_profiles` | 存储用户匿名档案与授权信息 | `openid` 字段使用 Mongo FLE 加密，`openid_hash` 用于幂等校验 |
| `assessment_submissions` | 保存量表作答结果 | MVP 阶段每个用户仅允许一条记录 |
| `score_reports` | 存储评分结果与追溯信息 | 与 `assessment_submissions` 1:1 对应 |
| `export_audit_logs` | 记录导出脚本执行情况 | 支撑审计与合规追踪 |
| `instrument_catalog` | 量表配置缓存，可由 YAML 同步 | 仅在部署脚本中维护，不对外暴露 |

## participant_profiles
- `_id` (ObjectId)
- `openid` (Binary, FLE encrypted, required): 原始 OpenID；仅在服务端解密
- `openid_hash` (String, length 64, unique): 使用 HMAC-SHA256(OpenID, secret) 生成
- `anonymous_code` (String, 2-32, required)
- `gender` (String enum: `male`, `female`, `other`, required)
- `age` (Number, required, min 18, max 120)
- `education_level` (String enum, optional)
- `marital_status` (String enum, optional)
- `consent_version` (String, required)
- `consented_at` (ISODate, required)
- `created_at` / `updated_at` (ISODate, default now)
- **Validation**: `openid_hash` unique；未完成 consent 不允许创建；通过 schema (Zod) 验证年龄范围。

## assessment_submissions
- `_id` (ObjectId)
- `participant_id` (ObjectId ref → participant_profiles._id, unique in MVP)
- `instrument_code` (String enum: `SAS`, `SDS`, `SCL90`, required)
- `instrument_version` (String, required)
- `responses` (Document, required): 题号 → 选项值（Number, 1-5）
- `started_at` / `submitted_at` (ISODate)
- `delivery_channel` (String, default `wechat_h5`)
- `metadata` (Document): 客户端信息、题目顺序等
- `deleted_at` (ISODate, optional): 30 天清理后标记
- **Validation**: `responses` 必须覆盖量表题目；`submitted_at` ≥ `started_at`；确保同一 `participant_id` 不重复提交。

## score_reports
- `_id` (ObjectId)
- `submission_id` (ObjectId ref → assessment_submissions._id, unique)
- `raw_score` (Number, required)
- `standard_score` (Number, optional)
- `dimension_scores` (Document, required): 维度名称 → 分数
- `severity_level` (String enum: `normal`, `mild`, `moderate`, `severe`, optional)
- `algorithm_code` (String enum: `SAS_V1`, `SDS_V1`, `SCL90_V1`, etc.)
- `algorithm_version` (String, required)
- `scored_at` (ISODate, required)
- `scored_by` (String, default `automated-script`)
- **Validation**: 字段范围由 scoring 模块校验；不可原地修改，复算需生成新文档并更新引用。

## export_audit_logs
- `_id` (ObjectId)
- `executed_at` (ISODate, required)
- `executed_by` (String, required)
- `range_start` / `range_end` (ISODate, required)
- `record_count` (Number, required)
- `output_paths` (Array[String], required)
- `checksum` (String, required)
- `notes` (String, optional)

## instrument_catalog
- 物理存储在 `packages/scoring/config/*.yaml`
- NestJS 启动时导入至内存或 Redis 缓存；必要时同步至 `instrument_catalog` 集合用于审计
- 字段：`code`、`name`、`language`、`version`、`items`（题干、选项、是否反向、维度）、`scoring`（标准分公式、阈值）、`references`

## Relationships & Lifecycle
- `participant_profiles (1)` ── `(1) assessment_submissions`：MVP 阶段限制为一次作答；未来解锁多次评估时增加 `iteration` 字段并调整唯一索引。
- `assessment_submissions (1)` ── `(1) score_reports`：提交后触发队列/任务生成评分。
- `export_audit_logs` 通过 `range_start`/`range_end` 与导出文件建立间接关联。
- 30 天保留策略：清理任务软删除（填充 `deleted_at`）并在审计通过后物理删除；审计日志至少保留 1 年。

## Indexing Strategy
- `participant_profiles.openid_hash`：唯一索引，快速判定重复访问。
- `assessment_submissions.instrument_code + submitted_at`：复合索引用于导出查询。
- `score_reports.severity_level`：单字段索引用于内部统计。
- `export_audit_logs.executed_at`：时间序索引用于审计检索。

## Retention & Deletion Workflow
1. 每日 00:30 触发清理任务，筛选 `submitted_at < now() - 30 days` 的 `assessment_submissions` 及关联 `score_reports`、`participant_profiles`（若无其他数据引用）。
2. 为每次清理写入 `export_audit_logs` 中的 `notes` 字段，记录删除数量与校验哈希。
3. 删除 `exports/` 目录下超过 30 天的导出文件，更新审计记录。
4. 生成清理摘要（CSV/JSON）供合规审计归档。

## Security Considerations
- OpenID、匿名档案等敏感字段必须通过 Mongo FLE 加密；密钥存储在本地 KMS 文件或云 KMS。
- HMAC 哈希用于查询与唯一性，高敏感字段永不明文暴露。
- 所有集合包含 `created_at`/`updated_at` 字段，便于追溯。
- 导出脚本需在内存中解密后再生成结果，完毕后立即清理临时缓存。

## Future Flexibility
- 若允许重复评估，在 `assessment_submissions` 添加 `iteration`，并允许根据配置解锁；评分模块需处理时间序列分析。
- 支持多语言量表时，在配置与文档上增加 `locale` 字段，同时在前端根据语言包渲染。
