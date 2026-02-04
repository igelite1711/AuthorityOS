# Authority OS — Operational Dashboards

## 1. System Health & Risk Dashboard

### 🟢 Real-Time Health Score
**Current Score**: `100.00` / 100
**Trend**: ➡ Stable (24h)
**Threshold**: 0.95 (CRITICAL)

### 🔴 Blast Radius Heatmap
*Visualized risk propagation paths based on `mermaid_dag.mmd`*

- **High Risk Nodes**: `INV-F02` (Log), `INV-G02` (Accountability)
- **Active Incidents**: 0
- **Suppressed Alerts**: 0

---

## 2. Invariant Status Board

| Layer | Status | Active Violations | Rollbacks (24h) |
|-------|--------|-------------------|-----------------|
| **Foundation** | 🟢 ON | 0 | 0 |
| **Validation** | 🟢 ON | 0 | 2 (Input Rejected) |
| **Guarantees** | 🟢 ON | 0 | 0 |
| **Detection** | 🟢 ON | 0 | 1 (Orphan Detect) |
| **Edge Cases** | 🟢 ON | 0 | 0 |
| **Evolution** | 🟢 ON | 0 | 0 |
| **Governance** | 🟢 ON | 0 | 0 |

---

## 3. Rollback Event Log (Recent)

| Time | Invariant | Type | Action |
|------|-----------|------|--------|
| 15:10:00 | INV-V01 | Validation | SUBMISSION_REJECTED |
| 15:05:22 | INV-D01 | Detection | DECISION_QUARANTINED |
| 14:55:01 | INV-V04 | Validation | COMPLIANCE_REJECTED |

---

## 4. Verification Gate Metrics

- **Transitions Attempted**: 1,450
- **Blocked**: 3 (0.2%)
- **Latency**: 12ms (avg) / 45ms (p99)
- **False Positives**: 0%

---

## 5. DAG Integrity Monitor

```mermaid
graph TD
    status[DAG Status: HEALTHY]
    cycles[Cycles Detected: 0]
    orphans[Orphan Nodes: 0]
    depth[Max Depth: 5]
    
    style status fill:#0f0,stroke:#333,stroke-width:2px
```

*Live view generated from `dependency_graph.json`*
