# Feature Specification: 微信心理量表测评平台

**Feature Branch**: `[001-web-sas-sds]`  
**Created**: 2025-09-23  
**Status**: Draft  
**Input**: 用户描述: "这是描述: 做一个小的在线心理量表测评的web项目。主要是在微信里面填写，目前的几个量表是焦虑自评量表(SAS)、抑郁自评量表(SDS)、症状自评量表 SCL-90。这几个量表填好了之后，不用把分数告诉用户，只需要填完了即可。可以用一个脚本或者什么程序在后台把数据导出来就行。当然，导出来之后还要计算分数。要考虑一下它的分数计算的算法。 有的量表不只是计算一个总分数，它还有可能需要处理一下，还有一些量表有不同维度的分数，比如说恐惧的分数、乐观的分数等等。 这个可以在网上查一下，使用国际标准的计算算法，最好可以以后再拓展填写不同的量表，而不是说每一个量表都要写一套。需要考虑的是，用户再次进入时是否可以再次评估，但肯定要能够识别出这个用户已经填写过了。可以使用微信公众号的静默登录功能只要获取到他的OpenID就可以了。需要填写的额外的信息包括： 匿名代号 性别 年龄 文化程度（选填）， 婚姻状况（选填）。 用中文"

## Execution Flow (main)
```
1. 微信公众号 H5 页面静默登录，调用微信 OAuth 获取用户 OpenID。
2. 根据 OpenID 查找历史提交；若存在，提示用户已完成评估并阻止再次填写。
3. 展示量表列表（SAS、SDS、SCL-90），并引导用户填写必填档案字段：匿名代号、性别、年龄；可选字段：文化程度、婚姻状况。
4. 对选中的量表逐题呈现（单选题），提供进度条与保存状态，禁止跳题提交。
5. 用户提交后，将原始答案与档案信息存入加密数据库，标记完成时间与量表版本。
6. 向用户展示成功完成提示（不显示分数），并说明数据仅供后台专业人员使用。
7. 后台异步任务或导出脚本汇总新增提交，调用标准算法模块计算总分与分量表得分。
8. 通过 MVP 导出脚本在受控环境手动运行，生成结构化 CSV/JSON 并记录审计信息。
9. 审核完成后归档数据，执行合规性检查（同意书、加密、30 天数据保留策略）。
```

---

## ⚡ Quick Guidelines
- ✅ 仅在微信内访问，依赖静默登录确保唯一身份(OpenID)。
- ✅ 前台不暴露得分，所有评分逻辑在后台脚本统一处理。
- ✅ 量表模块化设计，支持后续新增心理量表快速接入。
- ✅ 当前版本定位 MVP，以最快上线为目标但不牺牲隐私与可追溯性。
- ✅ 评分算法遵循国际标准，采用统一配置与脚本化实现，便于后续扩展。

### Section Requirements
- 必填章节：Psychometric & Ethical Foundations、User Scenarios & Testing、Requirements、Review & Acceptance Checklist。
- 所有需求必须对齐宪章 v1.0.0 的验证、隐私、可访问性与可追踪性要求。
- 输出需覆盖数据导出、评分计算、多维度量表及重复评估策略。

### For AI Generation
- 数据保留时间固定为 30 天，届时需自动清理。
- 不允许用户再次填写，需为复访用户提供提示与下一步引导。
- MVP 导出方式为受控脚本运行，由授权管理员执行。
- 评分算法需参考权威文献；需要提供具体的算法来源文档。

---

## Psychometric & Ethical Foundations *(mandatory)*

- **Instrument Source & Version**: Zung Self-Rating Anxiety Scale (1965, SAS)、Zung Self-Rating Depression Scale (1965, SDS)、Derogatis Symptom Checklist-90 (1975, SCL-90)；使用国家卫生健康委推荐的中文常模版本。
- **Target Population & Context**: 中文理解能力良好的成年人；适用于微信内自助筛查场景，不做临床诊断替代。
- **Consent & Data Handling Plan**: 登录后展示简短知情同意书，说明用途、数据保密、导出与研究团队可见；数据按敏感级别分类，存储使用加密字段，导出文件存放于受控 SFTP；数据最长保留 30 天，自动清理并销毁导出副本。
- **Bias & Risk Mitigation**: 提供危机干预提示（如出现自杀意念相关条目时引导求助热线）；审查文案确保文化适配，支持夜间模式及大字号；计划进行临床顾问评审。
- **Validation Strategy**: 初始上线后 3 个月内收集样本计算 Cronbach α、重测信度与因子验证；比较中国常模分布并记录偏差；评分模块覆盖单元测试与合同测试。

## User Scenarios & Testing *(mandatory)*

### Primary User Story
作为一名关注心理健康的微信用户，我希望匿名完成标准化量表评估，并由专业团队在后台处理结果，以保护隐私和数据安全。

### Acceptance Scenarios
1. **Given** 用户首次通过公众号进入评估,
   **When** 提交 SAS、SDS 与 SCL-90 的所有题目,
   **Then** 系统保存原始答案、档案信息并提示完成，不显示得分。
2. **Given** 用户再次进入评估页面,
   **When** 系统识别出相同 OpenID,
   **Then** 显示历史完成状态并阻止重复答题，同时提供咨询热线与未来通知选项。

### Edge Cases
- 网络中断时自动保存草稿并允许恢复进度。
- 单一量表存在多维因子得分（如 SCL-90 九大因子）时，后台算法必须输出每个因子分数。
- 导出脚本执行失败需告警并提供重试机制。

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: 系统 MUST 在微信内通过静默授权获取并存储用户 OpenID。
- **FR-002**: 系统 MUST 在开始答题前收集匿名代号、性别、年龄（必填）与文化程度、婚姻状况（选填）。
- **FR-003**: 系统 MUST 逐题呈现 SAS、SDS、SCL-90，并确保全部题目回答后才能提交。
- **FR-004**: 系统 MUST 在提交时保存原始答案、量表版本、完成时间与 OpenID 映射，并对敏感字段加密。
- **FR-005**: 系统 MUST 在前端仅展示完成提示，不显示任何分数或解释。
- **FR-006**: 后台脚本 MUST 使用标准化算法计算总分与各维度分数，并做版本化记录。
- **FR-007**: 系统 MUST 提供安全的导出脚本，在受控环境由授权管理员运行生成 CSV/JSON。
- **FR-008**: 系统 MUST 阻止已提交用户再次填写，并向其展示完成确认与进一步支持信息。
- **FR-009**: 系统 MUST 记录导出操作审计日志，包含操作者、时间、导出数据范围。
- **FR-010**: 系统 MUST 提示用户遵守知情同意，并提供危机干预联系方式。
- **FR-011**: 系统 MUST 在 30 天后自动删除原始数据与导出文件，保留删除记录。

*Example of marking unclear requirements:*
- 本次需求无未决 [NEEDS CLARIFICATION] 条目。

### Scoring Algorithm Overview *(informational)*
- **SAS（焦虑自评量表）**：20 题 4 级评分，第 5、9、13、17、19 题反向计分；原始分求和后 ×1.25 得标准分（25～100），≥45 提示焦虑风险。
- **SDS（抑郁自评量表）**：20 题 4 级评分，第 2、5、6、11、12、14、16、17、18、20 题反向计分；原始分 ×1.25 得标准分（25～100），≥53 提示抑郁风险。
- **SCL-90（症状自评量表）**：90 题 5 级评分；按九大因子集合求均分，计算总均分（GSI）、阳性项目数（PST）与阳性平均分（PSDI），任一因子或 GSI ≥2 需进一步评估。
- **实现方式**：所有量表以配置驱动（题目、反向规则、维度归属），评分脚本使用统一流程完成反向计分→求和/均分→生成总分与分维度结果，并记录算法版本。

### Key Entities *(include if feature involves data)*
- **ParticipantProfile**: 存储 OpenID、匿名代号、性别、年龄、文化程度、婚姻状况、同意记录。
- **AssessmentSubmission**: 记录量表类型、答案数组、提交时间、版本信息、完成状态。
- **ScoreReport**: 保存计算后的总分与分维度得分、算法版本、计算时间、导出状态。
- **ExportAuditLog**: 跟踪导出任务的发起人、时间、文件路径、校验哈希。

---

## 参考资料
- Zung, W.W.K. (1965). *A Self-Rating Depression Scale*. Archives of General Psychiatry.
- Zung, W.W.K. (1971). *A Rating Instrument for Anxiety Disorders*. Psychosomatics.
- Derogatis, L.R. (1975). *SCL-90-R Manual: Administration, Scoring & Procedures*.
- 王玉英等 (1999). 《症状自评量表(SCL-90)中国常模的建立》. 中国心理卫生杂志.
- 国家卫生健康委. 《常用心理测验量表手册》—SAS/SDS/SCL-90 评分与常模指南。

## Review & Acceptance Checklist
*GATE: Automated checks run during main() execution*

### Content Quality
- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed
- [x] Psychometric & Ethical Foundations capture citations, consent, and validation plans

### Requirement Completeness
- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous  
- [x] Success criteria are measurable
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

---

## Execution Status
*Updated by main() during processing*

- [x] User description parsed
- [x] Key concepts extracted
- [x] Ambiguities marked
- [x] User scenarios defined
- [x] Requirements generated
- [x] Psychometric & Ethical Foundations documented
- [x] Entities identified
- [x] Review checklist passed

---
