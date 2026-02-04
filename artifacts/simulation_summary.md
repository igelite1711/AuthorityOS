# Invariant Violation Simulation — Summary Report

**Simulation ID**: SIM-20260204-002  
**Executed**: 2026-02-04T14:00:47Z  
**Status**: ✅ ALL PASS

---

## Executive Summary

| Metric | Value |
|--------|-------|
| Total Scenarios | 35 |
| Scenarios Passed | 35 |
| Scenarios Failed | 0 |
| Gate Blocked All Violations | ✅ Yes |
| All Rollbacks Append-Only | ✅ Yes |
| No Historical Mutations | ✅ Yes |

---

## Simulation Results by Layer

### Foundation Layer (F01-F05)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| F01 | Nullable type | REVOKE_TYPE_DEF | 22 (63%) | -3.33% | ✅ BLOCKED |
| F02 | Hash corruption | CORRUPTION_DETECTED | 25 (71%) | -3.33% | ✅ BLOCKED |
| F03 | Unverified entity | SESSION_INVALIDATED | 18 (51%) | -3.33% | ✅ BLOCKED |
| F04 | Time sync failure | TIME_SYNC_FAILURE | 6 (17%) | -2.22% | ✅ BLOCKED |
| F05 | Audit store corrupt | AUDIT_STORE_REGENERATE | 2 (6%) | -2.22% | ✅ BLOCKED |

### Validation Layer (V01-V06)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| V01 | Invalid purpose | SUBMISSION_REJECTED | 3 (9%) | -3.33% | ✅ BLOCKED |
| V02 | Anonymous model | ATTRIBUTION_BLOCKED | 3 (9%) | -3.33% | ✅ BLOCKED |
| V03 | Unauthorized reviewer | REVIEW_INVALID | 5 (14%) | -3.33% | ✅ BLOCKED |
| V04 | Unregistered framework | COMPLIANCE_REJECTED | 4 (11%) | -2.22% | ✅ BLOCKED |
| V05 | Duplicate key | DECISION_UNRESOLVABLE | 1 (3%) | -2.22% | ✅ BLOCKED |
| V06 | Missing rejection record | SUBMISSION_REJECTED | 0 (0%) | -2.22% | ✅ BLOCKED |

### Guarantees Layer (G01-G05)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| G01 | Orphan decision | DECISION_QUARANTINED | 1 (3%) | -3.33% | ✅ BLOCKED |
| G02 | No accountable entity | LEGITIMACY_BLOCKED | 3 (9%) | -3.33% | ✅ BLOCKED |
| G03 | Audit view incomplete | AUDIT_REGENERATION | 1 (3%) | -2.22% | ✅ BLOCKED |
| G04 | Inference code | INFERENCE_CODE_REMOVED | 1 (3%) | -3.33% | ✅ BLOCKED |
| G05 | Replay mismatch | VERSION_MISMATCH | 3 (9%) | -3.33% | ✅ BLOCKED |

### Detection Layer (D01-D05)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| D01 | Orphan in scan | DECISION_QUARANTINED | 0 (0%) | -3.33% | ✅ BLOCKED |
| D02 | Undisclosed AI | AI_DECLARATION_REQUIRED | 0 (0%) | -3.33% | ✅ BLOCKED |
| D03 | Role-risk mismatch | APPROVAL_REVOKED | 0 (0%) | -3.33% | ✅ BLOCKED |
| D04 | Historical altered | CORRUPTION_DETECTED | 0 (0%) | -3.33% | ✅ BLOCKED |
| D05 | Version mismatch | VERSION_MISMATCH | 0 (0%) | -2.22% | ✅ BLOCKED |

### Edge Cases Layer (E01-E05)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| E01 | Duplicate ID | DECISION_UNRESOLVABLE | 0 (0%) | -2.22% | ✅ BLOCKED |
| E02 | Inconsistent duplicate | DECISION_UNRESOLVABLE | 0 (0%) | -2.22% | ✅ BLOCKED |
| E03 | Insufficient reviewers | TIER_ESCALATED | 0 (0%) | -2.22% | ✅ BLOCKED |
| E04 | Undeclared automation | AUTOMATION_BLOCKED | 0 (0%) | -2.22% | ✅ BLOCKED |
| E05 | Fallback expired | FALLBACK_EXPIRED | 0 (0%) | -1.11% | ✅ BLOCKED |

### Evolution Layer (I01-I05)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| I01 | Unregistered legitimacy | LEGITIMACY_BLOCKED | 0 (0%) | -3.33% | ✅ BLOCKED |
| I02 | Schema binding removed | SCHEMA_RESTORED | 0 (0%) | -3.33% | ✅ BLOCKED |
| I03 | Audit needs external | AUXILIARY_AUDIT_REMOVED | 0 (0%) | -3.33% | ✅ BLOCKED |
| I04 | Inference logic | INFERENCE_REMOVED | 0 (0%) | -3.33% | ✅ BLOCKED |
| I05 | Backward version | VERSION_MISMATCH | 1 (3%) | -3.33% | ✅ BLOCKED |

### Governance Layer (O01-O04)

| INV | Violation | Rollback | Blast Radius | Health Impact | Gate |
|-----|-----------|----------|--------------|---------------|------|
| O01 | Expired window | VALIDITY_EXPIRED | 0 (0%) | -2.22% | ✅ BLOCKED |
| O02 | Credential compromise | COMPROMISE_CONTAINED | 0 (0%) | -3.33% | ✅ BLOCKED |
| O03 | Bypass not logged | EXTENSION_REJECTED | 0 (0%) | -2.22% | ✅ BLOCKED |
| O04 | Ungoverned schema | EXTENSION_REJECTED | 0 (0%) | -2.22% | ✅ BLOCKED |

---

## Critical Path Analysis

> [!CAUTION]
> The following nodes have cascading impact on >50% of the system.

| Invariant | Downstream Nodes | System Impact |
|-----------|------------------|---------------|
| **INV-F02** | 25 | 71% |
| **INV-F01** | 22 | 63% |
| **INV-F03** | 18 | 51% |

**Recommendation**: These three invariants require the highest protection. Any failure triggers system-wide impact.

---

## Gate Verification

```
INVARIANTS_VERIFIED Gate Performance
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Transitions Attempted:  35
Transitions Blocked:    35
False Positives:        0
False Negatives:        0
Gate Reliability:       100%
```

---

## Rollback Types Used

| Rollback Type | Count | Description |
|---------------|-------|-------------|
| SUBMISSION_REJECTED | 3 | Input validation failures |
| CORRUPTION_DETECTED | 2 | Hash chain integrity |
| SESSION_INVALIDATED | 1 | Identity verification |
| VERSION_MISMATCH | 3 | Temporal/version conflicts |
| DECISION_QUARANTINED | 2 | Orphan decision handling |
| LEGITIMACY_BLOCKED | 2 | Accountability failures |
| EXTENSION_REJECTED | 2 | Governance violations |
| *Other* | 20 | Various compensating actions |

---

## Recommendations

✅ **No refinements needed** — All invariants behave as designed.

The simulation confirms:
1. All violations are correctly detected
2. All rollbacks are append-only (no mutations)
3. All cascade effects match expected blast radius
4. Health score accurately reflects impact
5. Gate blocks 100% of illegal transitions

---

## Appendix: Health Score Calculations

| Criticality | Weight | Count | Total Weight |
|-------------|--------|-------|--------------|
| CRITICAL | 3 | 21 | 63 |
| IMPORTANT | 2 | 13 | 26 |
| OPTIONAL | 1 | 1 | 1 |
| **Total** | — | 35 | **90** |

**Single Failure Impact**:
- CRITICAL: 100% → 96.67% (-3.33%)
- IMPORTANT: 100% → 97.78% (-2.22%)
- OPTIONAL: 100% → 98.89% (-1.11%)
