# Tasks: [FEATURE NAME]

**Input**: Design documents from `/specs/[###-feature-name]/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/

## Execution Flow (main)
```
1. Load plan.md from feature directory
   → If not found: ERROR "No implementation plan found"
   → Extract: tech stack, libraries, structure
2. Load optional design documents:
   → data-model.md: Extract entities → model tasks
   → contracts/: Each file → contract test task
   → research.md: Extract decisions → setup tasks
3. Generate tasks by category:
   → Setup: project init, dependencies, linting
   → Compliance & Safeguards: consent UX, privacy controls, access reviews
   → Tests: contract tests, integration tests, statistical validation harnesses
   → Core: assessment models, scoring services, delivery channels
   → Integration: data pipelines, observability, reporting sinks
   → Monitoring & Polish: anomaly detection, documentation, performance
4. Apply task rules:
   → Different files = mark [P] for parallel
   → Same file = sequential (no [P])
   → Tests before implementation (TDD)
5. Number tasks sequentially (T001, T002...)
6. Generate dependency graph
7. Create parallel execution examples
8. Validate task completeness:
   → All contracts have tests?
   → All entities have models?
   → All endpoints implemented?
   → Compliance & Safeguard tasks cover consent, privacy, accessibility, and bias mitigation?
   → Monitoring tasks instrument scoring provenance and alerting?
9. Return: SUCCESS (tasks ready for execution)
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/`, `tests/` at repository root
- **Web app**: `backend/src/`, `frontend/src/`
- **Mobile**: `api/src/`, `ios/src/` or `android/src/`
- Paths shown below assume single project - adjust based on plan.md structure

## Phase 3.1: Setup
- [ ] T001 Create assessment module skeleton per implementation plan (e.g., `src/assessments/new_assessment/`)
- [ ] T002 Initialize runtime dependencies (statistical packages, compliance tooling, localization data)
- [ ] T003 [P] Configure linting, formatting, and data validation tooling
- [ ] T004 Establish secure environment variables and secrets handling for protected data

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3
**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**
- [ ] T005 [P] Contract test scoring request in `tests/contract/test_new_assessment_request.py`
- [ ] T006 [P] Contract test scoring response in `tests/contract/test_new_assessment_response.py`
- [ ] T007 [P] Integration test assessment delivery and scoring in `tests/integration/test_new_assessment_flow.py`
- [ ] T008 [P] Validation harness for reliability metrics in `tests/validation/test_new_assessment_metrics.py`
- [ ] T009 [P] Accessibility and consent regression test in `tests/accessibility/test_new_assessment_consent.py`

## Phase 3.3: Core Implementation (ONLY after tests are failing)
- [ ] T010 [P] Define assessment schema in `src/assessments/new_assessment/schema.py`
- [ ] T011 [P] Implement scoring engine in `src/assessments/new_assessment/scoring.py`
- [ ] T012 [P] Build delivery interface (CLI/API) in `src/interfaces/new_assessment.py`
- [ ] T013 Persist assessment results with provenance metadata in `src/data/new_assessment_repository.py`
- [ ] T014 Implement input validation and error taxonomy in `src/assessments/new_assessment/validators.py`

## Phase 3.4: Compliance, Integration & Monitoring
- [ ] T015 Wire consent capture and signature storage in `src/compliance/consent.py`
- [ ] T016 Configure encryption, access policies, and audit logging for sensitive responses
- [ ] T017 Integrate anomaly detection for score outliers in `src/monitoring/anomalies.py`
- [ ] T018 Publish structured events for scoring provenance to observability pipeline
- [ ] T019 Localize participant messaging and accessibility assets

## Phase 3.5: Polish
- [ ] T020 [P] Unit tests for edge-case scoring in `tests/unit/test_new_assessment_edges.py`
- [ ] T021 Performance tests meeting response-time SLOs
- [ ] T022 [P] Update clinical operations guide in `docs/new_assessment.md`
- [ ] T023 Red-team review of bias mitigation outcomes
- [ ] T024 Execute manual QA script covering consent, accessibility, and reporting

## Dependencies
- Tests (T005-T009) before implementation (T010-T014)
- T010 blocks T011 and T013
- T015 depends on T012
- Compliance & monitoring (T015-T019) before polish (T020-T024)

## Parallel Example
```
# Launch T005-T009 together:
Task: "Contract test scoring request in tests/contract/test_new_assessment_request.py"
Task: "Contract test scoring response in tests/contract/test_new_assessment_response.py"
Task: "Integration test assessment delivery and scoring in tests/integration/test_new_assessment_flow.py"
Task: "Validation harness for reliability metrics in tests/validation/test_new_assessment_metrics.py"
Task: "Accessibility and consent regression test in tests/accessibility/test_new_assessment_consent.py"
```

## Notes
- [P] tasks = different files, no dependencies
- Verify tests fail before implementing
- Commit after each task
- Front-load consent, privacy, accessibility, and monitoring work before feature release
- Avoid: vague tasks, same file conflicts

## Task Generation Rules
*Applied during main() execution*

1. **From Contracts**:
   - Each contract file → contract test task [P]
   - Each endpoint → implementation task
   
2. **From Data Model**:
   - Each entity → model creation task [P]
   - Relationships → service layer tasks
   
3. **From Constitution Safeguards**:
   - Consent, privacy, accessibility, and bias mitigation requirements → dedicated tasks before implementation
   - Monitoring and anomaly detection expectations → observability tasks with named owners

4. **From User Stories**:
   - Each story → integration test [P]
   - Quickstart scenarios → validation tasks

5. **Ordering**:
   - Setup → Compliance & Safeguards → Tests → Core Implementation → Integration → Monitoring & Polish
   - Dependencies block parallel execution

## Validation Checklist
*GATE: Checked by main() before returning*

- [ ] All contracts have corresponding tests
- [ ] All entities have model tasks
- [ ] All tests come before implementation
- [ ] Compliance & safeguard tasks precede functional delivery
- [ ] Monitoring and provenance tasks exist with clear owners
- [ ] Parallel tasks truly independent
- [ ] Each task specifies exact file path
- [ ] No task modifies same file as another [P] task
