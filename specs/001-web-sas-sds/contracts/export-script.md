# 导出脚本契约: scripts/export_submissions.py

## 概述
- **输入**: 起止时间（默认导出最近 30 天）；输出目录路径；格式选项（`csv`、`json` 或 `both`）。
- **输出**: 生成的 CSV/JSON 文件路径，包含评分后的量表数据；更新一条 `ExportAuditLog` 记录。
- **运行方式**: 仅限有权限的管理员在受控服务器执行。

## 命令行接口
```
python scripts/export_submissions.py \
  --start "2025-08-24T00:00:00Z" \
  --end "2025-09-23T23:59:59Z" \
  --format both \
  --output-dir /secure/exports
```

| 参数 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `--start` | ISO8601 datetime | `now()-30d` | 起始时间（含），UTC |
| `--end` | ISO8601 datetime | 当前时间 | 结束时间（含），UTC |
| `--format` | enum[`csv`,`json`,`both`] | `csv` | 导出文件格式 |
| `--output-dir` | 路径 | 必填 | 需为受控目录 |
| `--dry-run` | flag | `False` | 仅预览导出数量，不生成文件 |

## 输出文件结构
- **CSV 列**: `submission_id, anonymous_code, instrument_code, instrument_version, submitted_at, raw_score, standard_score, dimension_scores(json), severity_level`
- **JSON 字段**: 同 CSV，额外包含 `responses`、`algorithm_version`、`scored_at`、`score_operator`。

## 审计日志写入
- 创建 `ExportAuditLog` 记录，字段：
  - `executed_at`: UTC 时间
  - `executed_by`: 读取环境变量 `EXPORT_OPERATOR`
  - `range_start` / `range_end`
  - `record_count`
  - `output_paths`: 生成文件全路径列表
  - `checksum`: 双文件 SHA-256 组合值
  - `notes`: `dry-run` 时标记 `"DRY_RUN"`

## 失败处理
- 出现异常时退出码非 0，并输出 JSON 格式错误信息：`{"error": "detail", "code": "EXPORT_FAILED"}`。
- 完整错误日志写入 `logs/exports/{timestamp}.log`，供审计追踪。

## 测试约束
- 必须具备契约测试：使用 pytest + snapshots 验证导出文件结构；使用假数据检查 30 天过滤及加密字段解密流程。
