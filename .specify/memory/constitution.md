<!--
Sync Impact Report
Version change: N/A → 1.0.0
Modified principles: (initial issuance)
Added sections:
- Core Principles
- Operational Constraints
- Development Workflow Expectations
- Governance
Removed sections: none
Templates requiring updates:
- ✅ .specify/templates/plan-template.md
- ✅ .specify/templates/spec-template.md
- ✅ .specify/templates/tasks-template.md
Follow-up TODOs: none
-->
# Psychological Assessments Constitution

## Core Principles

### Validated Instruments First
Assessments MUST originate from peer-reviewed, psychometrically validated instruments before any
engineering work begins.
- Specifications MUST cite source publications, normative populations, and construct definitions for
  each instrument or subscale.
- Modifications to validated items MUST secure documented approval from a qualified clinical or
  research reviewer prior to implementation.
- Pilot data collection MUST include a validity plan (e.g., reliability coefficients, factor analysis)
  that is captured in `specs/*/research.md` before launch.
Rationale: Preserves clinical credibility and prevents unverifiable assessments from entering the
platform.

### Ethical Data Stewardship
Participant data MUST be collected, stored, analyzed, and disposed of according to HIPAA-equivalent
privacy, informed consent, and minimization standards.
- Data classification, consent language, retention period, and deletion workflow MUST be declared in
  every feature spec.
- Personally identifiable information (PII) MUST be encrypted at rest and in transit, and access MUST
  be auditable down to the individual request.
- Features handling sensitive traits MUST provide mitigation tasks for bias, stigmatization, and
  misuse before release.
Rationale: Protects participants and institutions, ensuring compliance with legal and ethical
obligations.

### Participant Safety & Accessibility
The platform MUST uphold psychological safety, cultural fairness, and accessible delivery for all
supported populations.
- Assessments MUST include plain-language guidance and crisis escalation paths wherever risk signals
  may surface.
- UI/UX deliverables MUST meet WCAG 2.2 AA (or higher) and provide alternate formats for screen
  readers and low-bandwidth contexts.
- Cultural or linguistic adaptations MUST be reviewed by domain experts and documented in specs and
  quickstart guides.
Rationale: Ensures instruments do not harm participants and remain inclusive across demographics.

### Transparent Scoring & Traceability
Scoring logic MUST be deterministic, reproducible, and traceable from raw response to reported
interpretation.
- Score calculators MUST be implemented as pure, side-effect-free modules with automated contract
  tests illustrating sample inputs and outputs.
- Every computed score, derived scale, and interpretation MUST log provenance metadata (instrument
  version, scoring revision, timestamp, operator) for longitudinal auditing.
- Any derived insights shared externally MUST link back to documentation explaining computation and
  acceptable use boundaries.
Rationale: Enables audits, reproducibility, and trust with clinicians and researchers.

### Continuous Validation & Quality Gates
Quality checkpoints MUST enforce TDD, statistical validation, and post-release monitoring.
- Tests MUST cover unit, contract, and integration layers before implementation is marked complete;
  failing tests are non-negotiable gates.
- Each release MUST define quantitative success metrics (reliability thresholds, response rates,
  error budgets) and document monitoring hooks.
- Regression reviews MUST revisit prior validation evidence whenever instruments, data pipelines, or
  reporting change.
Rationale: Sustains data integrity and long-term reliability of assessment outcomes.

## Operational Constraints
- Specifications MUST include a "Psychometric Evidence" appendix summarizing validation stats,
  populations, and limitations.
- Assessment pipelines MUST flow through dedicated `src/assessments/` modules with corresponding
  `tests/assessments/` coverage; scoring utilities MUST avoid direct database or network calls.
- All data exports MUST pass through anonymization or aggregation layers before leaving the protected
  environment.
- Observability MUST capture consent events, scoring invocations, and anomaly alerts in structured
  logs for audit readiness.

## Development Workflow Expectations
- Feature specs MUST leverage `.specify/templates/spec-template.md`, ensuring consent, privacy,
  instrument sourcing, and bias mitigation fields are populated before review.
- Implementation plans MUST document constitution checks explicitly, calling out validation evidence,
  data governance tasks, and accessibility accommodations.
- Task lists MUST stage compliance, testing, and documentation work ahead of functional delivery, in
  line with the "Continuous Validation & Quality Gates" principle.
- Agent context updates and runtime guidance documents MUST reference the current constitution
  version and highlight any new safeguards adopted during the feature.

## Governance
- This constitution supersedes conflicting development practices; exceptions require written approval
  from the product owner, clinical lead, and security lead.
- Amendments MUST include: justification, redlined changes, impact on validation evidence, and a
  rollout plan covering documentation and training.
- Versioning follows semantic rules: MAJOR for refactoring principles or removing safeguards, MINOR
  for new principles or substantive expansions, PATCH for clarifications.
- Compliance reviews MUST occur quarterly and before any major release, auditing adherence to every
  principle and operational constraint.

**Version**: 1.0.0 | **Ratified**: 2025-09-23 | **Last Amended**: 2025-09-23
