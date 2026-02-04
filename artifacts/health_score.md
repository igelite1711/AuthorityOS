# Health Score — Authority OS

## Formula

```
Health Score = (Σ satisfied_weight) / (Σ total_weight) × 100
```

### Criticality Weights

| Criticality | Weight | Count | Total Weight |
|-------------|--------|-------|--------------|
| CRITICAL    | 3      | 21    | 63           |
| IMPORTANT   | 2      | 13    | 26           |
| OPTIONAL    | 1      | 1     | 1            |
| **Total**   | —      | 35    | **90**       |

---

## Invariant Weight Breakdown

### CRITICAL (Weight: 3) — Total: 63

| ID | Statement |
|----|-----------|
| INV-F01 | Types with branded identifiers |
| INV-F02 | Append-only SHA-256 hash chain |
| INV-F03 | Identity verification |
| INV-V01 | Decision submission validation |
| INV-V02 | AI attribution completeness |
| INV-V03 | Human review authorization |
| INV-G01 | Decision traceability |
| INV-G02 | Accountable entity per decision |
| INV-G04 | Model agnosticism |
| INV-G05 | Temporal integrity |
| INV-D01 | No unattributed decisions |
| INV-D02 | No silent AI |
| INV-D03 | No illegitimate approvals |
| INV-D04 | No retroactive modification |
| INV-I01 | Legitimacy from Decision ID |
| INV-I02 | Identity binding at schema |
| INV-I03 | Audit from core only |
| INV-I04 | Metadata only, no inference |
| INV-I05 | Forward-only versioning |
| INV-O02 | Credential compromise detection |

### IMPORTANT (Weight: 2) — Total: 26

| ID | Statement |
|----|-----------|
| INV-F04 | Time synchronization |
| INV-F05 | Audit views from log |
| INV-V04 | Compliance context versioning |
| INV-V05 | Idempotent submission |
| INV-V06 | Rejection records |
| INV-G03 | Audit readiness |
| INV-D05 | Correct framework version |
| INV-E01 | Atomic ID generation |
| INV-E02 | Idempotent duplicate handling |
| INV-E03 | Review tier scaling |
| INV-E04 | Automation bounds |
| INV-O01 | Validity window tracking |
| INV-O03 | Bypass pressure logging |
| INV-O04 | Schema extension governance |

### OPTIONAL (Weight: 1) — Total: 1

| ID | Statement |
|----|-----------|
| INV-E05 | Graceful identity fallback |

---

## Score Thresholds

| Range | Status | Action |
|-------|--------|--------|
| 100% | ✅ PERFECT | All invariants satisfied |
| 90-99% | ✅ HEALTHY | Operational, minor issues |
| 70-89% | ⚠️ DEGRADED | Investigate failed invariants |
| 50-69% | 🟡 WARNING | Escalate to governance |
| < 50% | 🔴 CRITICAL | System halt, require remediation |

---

## Impact Analysis

### Single CRITICAL Failure
- Weight lost: 3
- New score: 87/90 = **96.7%**
- Status: HEALTHY

### Single Foundation Failure (F01, F02, or F03)
- Weight lost: 3 + cascade effects
- Cascade impact: 18-25 downstream invariants affected
- Potential score: **< 50%** (system halt)

### All OPTIONAL Failures
- Weight lost: 1
- New score: 89/90 = **98.9%**
- Status: HEALTHY

---

## Real-Time Calculation

```python
def get_current_health() -> float:
    """
    Real-time health score for dashboard.
    """
    
    results = run_all_invariant_checks()
    
    WEIGHTS = {"CRITICAL": 3, "IMPORTANT": 2, "OPTIONAL": 1}
    
    total = 0
    satisfied = 0
    
    for inv in ALL_INVARIANTS:
        weight = WEIGHTS[inv.criticality]
        total += weight
        if results[inv.id].passed:
            satisfied += weight
    
    return (satisfied / total) * 100
```

---

## Current Authority OS Health

| Metric | Value |
|--------|-------|
| Total Invariants | 35 |
| Passed | 35 |
| Failed | 0 |
| Health Score | **100%** |
| Status | ✅ PERFECT |
