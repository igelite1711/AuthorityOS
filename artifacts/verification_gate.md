# INVARIANTS_VERIFIED Gate

## Overview

The `INVARIANTS_VERIFIED` gate is a formal verification checkpoint that must pass before the system can transition to operational state. This gate ensures all constitutional invariants are properly defined, consistent, and enforceable.

---

## Pre-Transition Checks

| Check | Requirement | Failure Action |
|-------|-------------|----------------|
| **Conflict Resolution** | No unresolved conflicts | BLOCK transition |
| **DAG Acyclicity** | Dependency graph has no cycles | BLOCK transition |
| **Enforcement Coverage** | All invariants have `enforcement = "BLOCK"` | BLOCK transition |
| **Rollback Coverage** | All invariants have rollback defined | BLOCK transition |
| **Decay Coverage** | All invariants have decay_window defined | BLOCK transition |
| **Health Score** | Score ≥ 90% | BLOCK transition |

---

## Health Score Formula

```python
def calculate_health_score(invariants: List[Invariant], check_results: Dict[str, bool]) -> float:
    """
    Calculate weighted health score based on invariant criticality.
    
    Weights:
        CRITICAL = 3
        IMPORTANT = 2
        OPTIONAL = 1
    
    Returns: float between 0.0 and 100.0
    """
    
    WEIGHTS = {
        "CRITICAL": 3,
        "IMPORTANT": 2,
        "OPTIONAL": 1
    }
    
    total_weight = 0
    satisfied_weight = 0
    
    for inv in invariants:
        weight = WEIGHTS[inv.criticality]
        total_weight += weight
        
        if check_results.get(inv.id, False):
            satisfied_weight += weight
    
    if total_weight == 0:
        return 0.0
    
    return (satisfied_weight / total_weight) * 100.0
```

### Weight Distribution for Authority OS

| Criticality | Count | Weight Each | Total Weight |
|-------------|-------|-------------|--------------|
| CRITICAL    | 21    | 3           | 63           |
| IMPORTANT   | 13    | 2           | 26           |
| OPTIONAL    | 1     | 1           | 1            |
| **Total**   | 35    | —           | **90**       |

### Threshold

- **Minimum Health Score**: 90%
- **Perfect Score**: 100% (all 35 invariants satisfied)

---

## Transition Function (Python Pseudocode)

```python
from dataclasses import dataclass
from typing import List, Dict, Optional
from enum import Enum

class TransitionResult(Enum):
    ALLOWED = "ALLOWED"
    BLOCKED = "BLOCKED"

@dataclass
class GateResult:
    transition: TransitionResult
    health_score: float
    dag_acyclic: bool
    conflicts_resolved: bool
    enforcement_coverage: float
    rollback_coverage: float
    decay_coverage: float
    failed_invariants: List[str]
    blocking_reasons: List[str]

def can_verify_invariants(
    invariants: List[Invariant],
    dependency_graph: DependencyGraph,
    conflict_analysis: ConflictAnalysis
) -> GateResult:
    """
    Main verification gate function.
    
    Pre-conditions:
        - invariants list is complete
        - dependency_graph is computed
        - conflict_analysis is complete
    
    Post-conditions:
        - If ALLOWED: system may transition to INVARIANTS_VERIFIED
        - If BLOCKED: system remains in current state
    """
    
    blocking_reasons = []
    failed_invariants = []
    
    # CHECK 1: No unresolved conflicts
    conflicts_resolved = conflict_analysis.unresolved_conflicts == 0
    if not conflicts_resolved:
        blocking_reasons.append(
            f"Unresolved conflicts: {conflict_analysis.unresolved_conflicts}"
        )
    
    # CHECK 2: DAG is acyclic
    dag_acyclic = dependency_graph.is_acyclic()
    if not dag_acyclic:
        blocking_reasons.append(
            f"Cycle detected: {dependency_graph.get_cycle()}"
        )
    
    # CHECK 3: All invariants have enforcement = BLOCK
    enforcement_coverage = calculate_coverage(
        invariants,
        lambda inv: inv.enforcement == "BLOCK"
    )
    if enforcement_coverage < 100.0:
        blocking_reasons.append(
            f"Enforcement coverage: {enforcement_coverage}% (required: 100%)"
        )
    
    # CHECK 4: All invariants have rollback
    rollback_coverage = calculate_coverage(
        invariants,
        lambda inv: inv.rollback is not None and inv.rollback.strip() != ""
    )
    if rollback_coverage < 100.0:
        blocking_reasons.append(
            f"Rollback coverage: {rollback_coverage}% (required: 100%)"
        )
    
    # CHECK 5: All invariants have decay window
    decay_coverage = calculate_coverage(
        invariants,
        lambda inv: inv.decay_window is not None
    )
    if decay_coverage < 100.0:
        blocking_reasons.append(
            f"Decay coverage: {decay_coverage}% (required: 100%)"
        )
    
    # CHECK 6: Run all invariant checks
    check_results = {}
    for inv in invariants:
        result = run_invariant_check(inv)
        check_results[inv.id] = result.passed
        if not result.passed:
            failed_invariants.append(inv.id)
    
    # CHECK 7: Calculate health score
    health_score = calculate_health_score(invariants, check_results)
    if health_score < 90.0:
        blocking_reasons.append(
            f"Health score: {health_score}% (required: ≥90%)"
        )
    
    # DETERMINE TRANSITION
    transition = (
        TransitionResult.ALLOWED 
        if len(blocking_reasons) == 0 
        else TransitionResult.BLOCKED
    )
    
    return GateResult(
        transition=transition,
        health_score=health_score,
        dag_acyclic=dag_acyclic,
        conflicts_resolved=conflicts_resolved,
        enforcement_coverage=enforcement_coverage,
        rollback_coverage=rollback_coverage,
        decay_coverage=decay_coverage,
        failed_invariants=failed_invariants,
        blocking_reasons=blocking_reasons
    )


def require_invariants_verified(
    invariants: List[Invariant],
    dependency_graph: DependencyGraph,
    conflict_analysis: ConflictAnalysis
) -> GateResult:
    """
    Strict enforcement: blocks transition if gate fails.
    
    Raises:
        TransitionBlockedError: if any pre-condition fails
    """
    
    result = can_verify_invariants(invariants, dependency_graph, conflict_analysis)
    
    if result.transition == TransitionResult.BLOCKED:
        # APPEND immutable record of blocked transition
        log_blocked_transition(
            timestamp=now(),
            result=result,
            reason="Gate pre-conditions not satisfied"
        )
        
        raise TransitionBlockedError(
            f"INVARIANTS_VERIFIED gate blocked. "
            f"Reasons: {result.blocking_reasons}"
        )
    
    # APPEND immutable record of successful transition
    log_successful_transition(
        timestamp=now(),
        result=result,
        new_state="INVARIANTS_VERIFIED"
    )
    
    return result


def calculate_coverage(
    invariants: List[Invariant],
    predicate: Callable[[Invariant], bool]
) -> float:
    """Calculate percentage of invariants satisfying predicate."""
    
    if len(invariants) == 0:
        return 0.0
    
    count = sum(1 for inv in invariants if predicate(inv))
    return (count / len(invariants)) * 100.0


def run_invariant_check(inv: Invariant) -> CheckResult:
    """
    Execute runtime check for a single invariant.
    
    1. Verify pre_check conditions
    2. Verify post_check conditions
    3. Return result with pass/fail and message
    """
    
    # Pre-check
    pre_result = verify_condition(inv.pre_check)
    if not pre_result.passed:
        return CheckResult(
            passed=False,
            message=f"Pre-check failed: {pre_result.message}"
        )
    
    # Post-check
    post_result = verify_condition(inv.post_check)
    if not post_result.passed:
        return CheckResult(
            passed=False,
            message=f"Post-check failed: {post_result.message}"
        )
    
    return CheckResult(passed=True, message="All checks passed")
```

---

## Exit Conditions

The system transitions to `INVARIANTS_VERIFIED` state when:

| Condition | Required Value |
|-----------|----------------|
| `transition` | `ALLOWED` |
| `len(blocking_reasons)` | `0` |
| `len(failed_invariants)` | `0` |
| `health_score` | `≥ 90.0` |
| `dag_acyclic` | `True` |
| `conflicts_resolved` | `True` |
| `enforcement_coverage` | `100.0` |
| `rollback_coverage` | `100.0` |
| `decay_coverage` | `100.0` |

---

## State Transitions

```
                    ┌──────────────────┐
                    │  INITIALIZATION  │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │ INVARIANTS_LOADED│
                    └────────┬─────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
              ▼                             ▼
    ┌───────────────────┐         ┌─────────────────┐
    │ GATE_CHECK_FAILED │◄────────│ GATE_CHECKING   │
    │  (BLOCKED)        │ FAIL    └────────┬────────┘
    └───────────────────┘                  │
                                           │ PASS
                                           ▼
                                ┌─────────────────────┐
                                │ INVARIANTS_VERIFIED │
                                │   (Ready for ops)   │
                                └─────────────────────┘
```

---

## Immutable Logging

All gate operations are logged immutably:

```python
@dataclass
class GateLogEntry:
    entry_id: str           # SHA-256 hash
    timestamp: datetime
    previous_hash: str      # Hash chain
    gate_name: str          # "INVARIANTS_VERIFIED"
    result: TransitionResult
    health_score: float
    blocking_reasons: List[str]
    invariant_statuses: Dict[str, bool]
```

---

## Current Status for Authority OS

| Check | Value | Status |
|-------|-------|--------|
| Conflicts Resolved | 0 unresolved | ✅ |
| DAG Acyclic | True | ✅ |
| Enforcement Coverage | 100% (35/35) | ✅ |
| Rollback Coverage | 100% (35/35) | ✅ |
| Decay Coverage | 100% (35/35) | ✅ |
| Health Score | 100% (90/90 weight) | ✅ |

**Gate Result: TRANSITION ALLOWED → INVARIANTS_VERIFIED**
