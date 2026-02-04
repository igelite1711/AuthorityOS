# Authority OS — Evolution Sandbox Guide

**Purpose**: This sandbox environment allows for the safe definition, testing, and graduated rollout of NEW invariants and policies without risking the stability of the live Constitutional Spine.

## 1. Evolution Workflow

1.  **Define**: Create new invariant in `sandbox/draft_invariants/`.
2.  **Conflict Check**: Run `conflict_analysis.json` against the new candidate.
3.  **Simulate**: Execute `simulation_report.json` with the new invariant in "Shadow Mode".
4.  **Promote**: Once verified, move to `artifacts/invariants.json` (Phase 1).

## 2. Directory Structure

```
d:/AuthorityOS/sandbox/
├── draft_invariants/       # New JSON definitions
├── shadow_policies/        # Draft policy.md updates
└── simulation_overrides/   # Test scenarios for new rules
```

## 3. Adding a New Invariant (Template)

**File**: `sandbox/draft_invariants/INV-X01_template.json`

```json
{
  "id": "INV-X01",
  "statement": "[Statement of the new invariant]",
  "type": "STATE",
  "criticality": "OPTIONAL",
  "enforcement": "LOG_ONLY", 
  "pre_check": "[Condition to check before]",
  "post_check": "[Condition to check after]",
  "rollback": "[Compensating action]",
  "dependencies": ["INV-F01"],
  "decay_window": "12_MONTHS",
  "owner": "governance/sandbox"
}
```

> **Note**: Start enforcement as `LOG_ONLY` or `SHADOW` to test impact before switching to `BLOCK`.

## 4. Re-Verification Triggers

Moving an invariant from Sandbox to Production triggers:
1.  **DAG Re-calculation**: `dependency_graph.json` update.
2.  **Conflict Analysis**: Full matrix re-scan.
3.  **Gate Validation**: `verification_gate.md` update.
