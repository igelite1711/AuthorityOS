# Policy Engine — Authority OS

## Overview

This document defines the runtime policy engine that enforces all 35 invariants. The engine:
- Executes pre_check before every applicable action
- Executes post_check after every applicable action
- Triggers rollback via append-only compensation on failure
- Blocks illegal state transitions

---

## Enforcement Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      POLICY ENGINE                          │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐     │
│  │ PRE_CHECK   │───▶│   ACTION    │───▶│ POST_CHECK  │     │
│  │ Validator   │    │  Executor   │    │ Validator   │     │
│  └─────────────┘    └─────────────┘    └─────────────┘     │
│         │                  │                  │             │
│         │ FAIL             │                  │ FAIL        │
│         ▼                  │                  ▼             │
│  ┌─────────────┐           │           ┌─────────────┐     │
│  │   BLOCK     │           │           │  ROLLBACK   │     │
│  │  + LOG      │           │           │ (append)    │     │
│  └─────────────┘           │           └─────────────┘     │
│                            ▼                               │
│                   ┌─────────────┐                          │
│                   │ IMMUTABLE   │                          │
│                   │    LOG      │                          │
│                   └─────────────┘                          │
└─────────────────────────────────────────────────────────────┘
```

---

## Invariant Registration

All invariants are registered at system initialization:

```python
POLICY_REGISTRY = {
    "INV-F01": InvariantPolicy(
        id="INV-F01",
        enforcement="BLOCK",
        pre_check=lambda ctx: ctx.typescript_strict_mode,
        post_check=lambda ctx: all([
            ctx.has_branded_type("DecisionId"),
            ctx.has_branded_type("EntityId"),
            ctx.has_branded_type("IdempotencyKey"),
            ctx.rejects_null_identity_at_compile_time
        ]),
        rollback=lambda ctx: ctx.append_record("REVOKE_TYPE_DEF", {
            "action": "regenerate_from_spine"
        }),
        criticality="CRITICAL",
        decay_window="60_MONTHS"
    ),
    # ... all 35 invariants registered
}
```

---

## Enforcement Points

### Foundation Layer (F01-F05)
| Invariant | Trigger Point | Enforcement |
|-----------|---------------|-------------|
| INV-F01 | Compilation | COMPILE_TIME |
| INV-F02 | Every log write | RUNTIME_CONTINUOUS |
| INV-F03 | Every identity check | RUNTIME_SYNC |
| INV-F04 | Every 60 seconds | RUNTIME_PERIODIC |
| INV-F05 | Every audit view request | RUNTIME_ON_DEMAND |

### Validation Layer (V01-V06)
| Invariant | Trigger Point | Enforcement |
|-----------|---------------|-------------|
| INV-V01 | Decision submission | RUNTIME_SYNC |
| INV-V02 | AI attribution attachment | RUNTIME_SYNC |
| INV-V03 | Human review submission | RUNTIME_SYNC |
| INV-V04 | Compliance context attachment | RUNTIME_SYNC |
| INV-V05 | Every submission (idempotency check) | RUNTIME_SYNC |
| INV-V06 | Every validation rejection | RUNTIME_SYNC |

### Guarantee Layer (G01-G05)
| Invariant | Trigger Point | Enforcement |
|-----------|---------------|-------------|
| INV-G01 | Decision retrieval | RUNTIME_ON_DEMAND + DAILY_SCAN |
| INV-G02 | Legitimacy grant | RUNTIME_SYNC |
| INV-G03 | Audit view generation | RUNTIME_ON_DEMAND |
| INV-G04 | Code deployment | COMPILE_TIME + CODE_REVIEW |
| INV-G05 | Historical query | RUNTIME_ON_DEMAND |

### Detection Layer (D01-D05)
| Invariant | Trigger Point | Enforcement |
|-----------|---------------|-------------|
| INV-D01 | Hourly scan + legitimacy grant | RUNTIME_SYNC + HOURLY_SCAN |
| INV-D02 | Daily audit | PERIODIC_AUDIT |
| INV-D03 | Every approval + daily audit | RUNTIME_SYNC + PERIODIC_AUDIT |
| INV-D04 | Continuous hash verification | RUNTIME_CONTINUOUS |
| INV-D05 | Framework application | RUNTIME_SYNC + PERIODIC_AUDIT |

---

## Runtime Monitor

```python
class PolicyEnforcer:
    def __init__(self, registry: Dict[str, InvariantPolicy]):
        self.registry = registry
        self.log = ImmutableLog()
    
    def enforce(self, action: Action, context: Context) -> ActionResult:
        """
        Execute action with invariant enforcement.
        
        1. Identify applicable invariants
        2. Run all pre_checks (BLOCK on any failure)
        3. Execute action
        4. Run all post_checks (ROLLBACK on any failure)
        5. Log result immutably
        """
        
        applicable = self.get_applicable_invariants(action)
        
        # PRE-CHECK PHASE
        for inv_id in applicable:
            policy = self.registry[inv_id]
            pre_result = policy.pre_check(context)
            
            if not pre_result:
                self.log.append({
                    "type": "PRE_CHECK_FAILED",
                    "invariant": inv_id,
                    "action": action.id,
                    "timestamp": now()
                })
                raise PolicyViolationError(f"Pre-check failed: {inv_id}")
        
        # EXECUTE ACTION
        try:
            result = action.execute(context)
        except Exception as e:
            self.log.append({
                "type": "ACTION_FAILED",
                "action": action.id,
                "error": str(e),
                "timestamp": now()
            })
            raise
        
        # POST-CHECK PHASE
        for inv_id in applicable:
            policy = self.registry[inv_id]
            post_result = policy.post_check(context)
            
            if not post_result:
                # ROLLBACK (append-only)
                policy.rollback(context)
                
                self.log.append({
                    "type": "POST_CHECK_FAILED_ROLLBACK",
                    "invariant": inv_id,
                    "action": action.id,
                    "rollback_executed": True,
                    "timestamp": now()
                })
                raise PolicyViolationError(f"Post-check failed: {inv_id}")
        
        # SUCCESS
        self.log.append({
            "type": "ACTION_SUCCEEDED",
            "action": action.id,
            "invariants_checked": applicable,
            "timestamp": now()
        })
        
        return result
```

---

## DAG-Based Dependency Resolution

Before checking any invariant, its dependencies must pass:

```python
def check_with_dependencies(self, inv_id: str, context: Context) -> bool:
    """
    Topologically sorted dependency resolution.
    """
    
    policy = self.registry[inv_id]
    
    # Check all dependencies first
    for dep_id in policy.dependencies:
        if not self.check_with_dependencies(dep_id, context):
            return False
    
    # Then check self
    return policy.pre_check(context) and policy.post_check(context)
```

---

## Append-Only Rollback

Rollbacks NEVER mutate historical records. They append compensating records:

```python
ROLLBACK_RECORD_TYPES = [
    "REVOKE_TYPE_DEF",
    "CORRUPTION_DETECTED",
    "SESSION_INVALIDATED",
    "TIME_SYNC_FAILURE",
    "AUDIT_STORE_REGENERATE",
    "SUBMISSION_REJECTED",
    "ATTRIBUTION_BLOCKED",
    "REVIEW_INVALID",
    "COMPLIANCE_REJECTED",
    "DECISION_UNRESOLVABLE",
    "LEGITIMACY_BLOCKED",
    "AUDIT_REGENERATION",
    "INFERENCE_CODE_REMOVED",
    "DECISION_QUARANTINED",
    "AI_DECLARATION_REQUIRED",
    "APPROVAL_REVOKED",
    "VERSION_MISMATCH",
    "TIER_ESCALATED",
    "AUTOMATION_BLOCKED",
    "FALLBACK_EXPIRED",
    "FEATURE_REMOVED",
    "SCHEMA_RESTORED",
    "AUXILIARY_AUDIT_REMOVED",
    "INFERENCE_REMOVED",
    "VALIDITY_EXPIRED",
    "COMPROMISE_CONTAINED",
    "EXTENSION_REJECTED"
]
```

---

## Dashboard Health Score

Real-time health score calculation for operational monitoring:

```python
def get_dashboard_health() -> DashboardHealth:
    """
    Calculate current system health for dashboard display.
    """
    
    invariant_statuses = {}
    
    for inv_id, policy in POLICY_REGISTRY.items():
        try:
            status = run_invariant_check(policy)
            invariant_statuses[inv_id] = status
        except Exception as e:
            invariant_statuses[inv_id] = {
                "passed": False,
                "error": str(e)
            }
    
    health_score = calculate_health_score(
        list(POLICY_REGISTRY.values()),
        {k: v["passed"] for k, v in invariant_statuses.items()}
    )
    
    return DashboardHealth(
        health_score=health_score,
        total_invariants=35,
        passed_invariants=sum(1 for v in invariant_statuses.values() if v["passed"]),
        failed_invariants=[k for k, v in invariant_statuses.items() if not v["passed"]],
        critical_path_status={
            "INV-F01": invariant_statuses.get("INV-F01", {}).get("passed", False),
            "INV-F02": invariant_statuses.get("INV-F02", {}).get("passed", False),
            "INV-F03": invariant_statuses.get("INV-F03", {}).get("passed", False)
        },
        last_check=now()
    )
```
