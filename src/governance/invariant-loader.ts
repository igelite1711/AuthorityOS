/**
 * Authority OS — Invariant Loader
 * 
 * Loads all 35 invariants into the registry for verification.
 */

import {
    InvariantDefinition,
    InvariantId,
    createInvariantId,
} from '../core/types';
import { registerInvariant } from './verification-gate';

// ============================================================================
// FOUNDATION INVARIANTS (F01-F05)
// ============================================================================

const FOUNDATION_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-F01'),
        statement: 'All core types are defined with branded identifiers preventing invalid states',
        dependencies: [],
        preconditions: ['TypeScript strict mode enabled'],
        postconditions: ['DecisionId, EntityId, IdempotencyKey are branded', 'null identity rejected at compile time'],
        rollback: 'Delete src/core/types.ts, regenerate from SPINE.md',
        enforcement: ['COMPILE_TIME'],
        criticality: 'CRITICAL',
        decayWindow: '60_MONTHS',
        owner: 'Core Team',
    },
    {
        id: createInvariantId('INV-F02'),
        statement: 'All log entries are append-only with SHA-256 hash chain',
        dependencies: [],
        preconditions: ['Storage backend initialized'],
        postconditions: ['verify() returns valid hash chain', 'modification attempts fail with hash mismatch'],
        rollback: 'Restore from last verified backup; reject all entries after corruption point',
        enforcement: ['RUNTIME_CONTINUOUS'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Security Team',
    },
    {
        id: createInvariantId('INV-F03'),
        statement: 'All entity identities are verified against credential authority',
        dependencies: [],
        preconditions: ['Identity authority reachable OR fallback mode active'],
        postconditions: ['CredentialVerification.valid === true for all accepted entities'],
        rollback: 'Invalidate session; require re-authentication',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'CRITICAL',
        decayWindow: '24_MONTHS',
        owner: 'Identity Team',
    },
    {
        id: createInvariantId('INV-F04'),
        statement: 'System time is synchronized within tolerance from verified sources',
        dependencies: [],
        preconditions: ['At least one time source reachable'],
        postconditions: ['Drift ≤ configured tolerance', 'drift alert raised if exceeded'],
        rollback: 'Enter degraded mode; reject time-sensitive operations',
        enforcement: ['RUNTIME_PERIODIC'],
        criticality: 'HIGH',
        decayWindow: '12_MONTHS',
        owner: 'Infrastructure Team',
    },
    {
        id: createInvariantId('INV-F05'),
        statement: 'Audit views derive exclusively from immutable log',
        dependencies: [createInvariantId('INV-F02')],
        preconditions: ['Immutable log accessible'],
        postconditions: ['Audit view contains no data not in immutable log'],
        rollback: 'Regenerate audit store from immutable log',
        enforcement: ['RUNTIME_ON_DEMAND'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Audit Team',
    },
];

// ============================================================================
// VALIDATION INVARIANTS (V01-V06)
// ============================================================================

const VALIDATION_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-V01'),
        statement: 'All decision submissions satisfy Input A validation rules',
        dependencies: [createInvariantId('INV-F01'), createInvariantId('INV-F03'), createInvariantId('INV-F04')],
        preconditions: ['Purpose registry loaded', 'taxonomy loaded', 'credentials verified', 'time synced'],
        postconditions: ['Purpose → mandate', 'context → taxonomy', 'AI ≠ null', 'risk matches heuristics'],
        rollback: 'Reject with immutable rejection record',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'CRITICAL',
        decayWindow: '12_MONTHS',
        owner: 'Validation Team',
    },
    {
        id: createInvariantId('INV-V02'),
        statement: 'All AI attributions declare model ID, version, training category, environment',
        dependencies: [createInvariantId('INV-F01')],
        preconditions: ['Model registry accessible'],
        postconditions: ['No null fields', 'no anonymous models', 'model registered'],
        rollback: 'Block legitimacy assessment',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'CRITICAL',
        decayWindow: '6_MONTHS',
        owner: 'AI Governance Team',
    },
    {
        id: createInvariantId('INV-V03'),
        statement: 'All human reviews are from verified, authorized reviewers',
        dependencies: [createInvariantId('INV-F01'), createInvariantId('INV-F03')],
        preconditions: ['Reviewer identity verified', 'role-risk matrix loaded'],
        postconditions: ['Reviewer authorized for risk level', 'action time-bounded', 'rationale present for overrides'],
        rollback: 'Log as invalid review attempt; do not apply',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'CRITICAL',
        decayWindow: '12_MONTHS',
        owner: 'Compliance Team',
    },
    {
        id: createInvariantId('INV-V04'),
        statement: 'All compliance contexts reference registered, versioned frameworks',
        dependencies: [createInvariantId('INV-F01')],
        preconditions: ['Framework registry loaded'],
        postconditions: ['Framework registered', 'version specified', 'jurisdiction consistent'],
        rollback: 'Reject with immutable rejection record',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '12_MONTHS',
        owner: 'Regulatory Team',
    },
    {
        id: createInvariantId('INV-V05'),
        statement: 'Duplicate submissions are detected and handled idempotently',
        dependencies: [createInvariantId('INV-F01'), createInvariantId('INV-F02')],
        preconditions: ['Idempotency key store accessible'],
        postconditions: ['Duplicate key → return existing Decision ID', 'no new record created'],
        rollback: 'N/A (idempotent by design)',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Core Team',
    },
    {
        id: createInvariantId('INV-V06'),
        statement: 'All validation rejections create immutable records',
        dependencies: [createInvariantId('INV-F02')],
        preconditions: ['Immutable log accessible'],
        postconditions: ['Rejection logged with reason, timestamp, input hash'],
        rollback: 'N/A (append-only)',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '36_MONTHS',
        owner: 'Audit Team',
    },
];

// ============================================================================
// GUARANTEE INVARIANTS (G01-G05)
// ============================================================================

const GUARANTEE_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-G01'),
        statement: 'Every registered decision can be reconstructed end-to-end',
        dependencies: [createInvariantId('INV-F02'), createInvariantId('INV-V01')],
        preconditions: ['Decision registered', 'log accessible'],
        postconditions: ['Decision ID → full record', 'all transitions logged', 'no orphans'],
        rollback: 'Mark decision as unresolvable; trigger audit alert',
        enforcement: ['RUNTIME_ON_DEMAND', 'PERIODIC_SCAN'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Core Team',
    },
    {
        id: createInvariantId('INV-G02'),
        statement: 'Every decision has at least one accountable entity',
        dependencies: [createInvariantId('INV-F03'), createInvariantId('INV-V03')],
        preconditions: ['Entity identity verified'],
        postconditions: ['≥1 accountable entity', 'human for MEDIUM+', 'no unsigned grants'],
        rollback: 'Block legitimacy grant',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'CRITICAL',
        decayWindow: '24_MONTHS',
        owner: 'Compliance Team',
    },
    {
        id: createInvariantId('INV-G03'),
        statement: 'Decisions are audit-ready at all times',
        dependencies: [createInvariantId('INV-F02'), createInvariantId('INV-F05')],
        preconditions: ['Audit store derived', 'log accessible'],
        postconditions: ['Audit view generated without additional data', 'compliance mapping reproducible'],
        rollback: 'Regenerate audit store',
        enforcement: ['RUNTIME_ON_DEMAND'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Audit Team',
    },
    {
        id: createInvariantId('INV-G04'),
        statement: 'Authority OS does not depend on any AI model behavior',
        dependencies: [createInvariantId('INV-F01'), createInvariantId('INV-V02')],
        preconditions: [],
        postconditions: ['No inference logic', 'model metadata only', 'replaceable references'],
        rollback: 'Remove inference code; restore metadata-only schema',
        enforcement: ['COMPILE_TIME', 'CODE_REVIEW'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Architecture Team',
    },
    {
        id: createInvariantId('INV-G05'),
        statement: 'Past decisions remain valid under their original rules',
        dependencies: [createInvariantId('INV-F02'), createInvariantId('INV-V04')],
        preconditions: ['Versioned frameworks', 'historical log preserved'],
        postconditions: ['Historical replay yields identical outcomes'],
        rollback: 'N/A (append-only history)',
        enforcement: ['RUNTIME_ON_DEMAND'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Core Team',
    },
];

// ============================================================================
// DETECTION INVARIANTS (D01-D05)
// ============================================================================

const DETECTION_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-D01'),
        statement: 'No decision exists without accountable entity',
        dependencies: [createInvariantId('INV-F02'), createInvariantId('INV-G02')],
        preconditions: ['Log scan capability'],
        postconditions: ['Scan returns zero missing identity', 'hard fail on legitimacy without attribution'],
        rollback: 'Quarantine decision; require attribution before proceeding',
        enforcement: ['RUNTIME_SYNC', 'PERIODIC_SCAN'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Compliance Team',
    },
    {
        id: createInvariantId('INV-D02'),
        statement: 'AI usage is always declared when present',
        dependencies: [createInvariantId('INV-F02'), createInvariantId('INV-V02')],
        preconditions: ['Process metadata accessible'],
        postconditions: ['Cross-check passes', 'no inconsistencies'],
        rollback: 'Flag decision for review; require AI declaration',
        enforcement: ['PERIODIC_AUDIT'],
        criticality: 'CRITICAL',
        decayWindow: '12_MONTHS',
        owner: 'AI Governance Team',
    },
    {
        id: createInvariantId('INV-D03'),
        statement: 'No approval by unauthorized reviewer',
        dependencies: [createInvariantId('INV-F03'), createInvariantId('INV-G02')],
        preconditions: ['Role-risk matrix loaded'],
        postconditions: ['Role-risk check passes', 'post-hoc audit finds no violations'],
        rollback: 'Revoke approval; require re-review by authorized reviewer',
        enforcement: ['RUNTIME_SYNC', 'PERIODIC_AUDIT'],
        criticality: 'CRITICAL',
        decayWindow: '12_MONTHS',
        owner: 'Compliance Team',
    },
    {
        id: createInvariantId('INV-D04'),
        statement: 'Past records cannot be altered',
        dependencies: [createInvariantId('INV-F02')],
        preconditions: ['Hash chain intact'],
        postconditions: ['Hash verification passes', 'append-only verified'],
        rollback: 'Restore from backup; reject entries after corruption',
        enforcement: ['RUNTIME_CONTINUOUS'],
        criticality: 'CRITICAL',
        decayWindow: '36_MONTHS',
        owner: 'Security Team',
    },
    {
        id: createInvariantId('INV-D05'),
        statement: 'Decisions are evaluated against correct framework version',
        dependencies: [createInvariantId('INV-V04'), createInvariantId('INV-G05')],
        preconditions: ['Framework versions tracked'],
        postconditions: ['Version mismatch raises alert', 'replay verification passes'],
        rollback: 'Re-evaluate with correct version',
        enforcement: ['RUNTIME_SYNC', 'PERIODIC_AUDIT'],
        criticality: 'HIGH',
        decayWindow: '12_MONTHS',
        owner: 'Regulatory Team',
    },
];

// ============================================================================
// EDGE CASE INVARIANTS (E01-E05)
// ============================================================================

const EDGE_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-E01'),
        statement: 'Decision IDs are generated atomically without duplicates',
        dependencies: [createInvariantId('INV-F01')],
        preconditions: ['ID generator initialized'],
        postconditions: ['Concurrent generation → unique IDs'],
        rollback: 'N/A (atomic by design)',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Core Team',
    },
    {
        id: createInvariantId('INV-E02'),
        statement: 'Duplicate submissions return same result without side effects',
        dependencies: [createInvariantId('INV-V05')],
        preconditions: ['Idempotency store accessible'],
        postconditions: ['Same input → same output', 'no duplicate records'],
        rollback: 'N/A (idempotent by design)',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Core Team',
    },
    {
        id: createInvariantId('INV-E03'),
        statement: 'Review requirements scale with risk classification',
        dependencies: [createInvariantId('INV-V01'), createInvariantId('INV-V03')],
        preconditions: ['Risk tier matrix loaded'],
        postconditions: ['LOW: auto within bounds', 'MEDIUM: 1 reviewer', 'HIGH: 2+ reviewers', 'CRITICAL: full review'],
        rollback: 'Apply stricter tier if uncertain',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '6_MONTHS',
        owner: 'Compliance Team',
    },
    {
        id: createInvariantId('INV-E04'),
        statement: 'All automated actions operate within declared bounds',
        dependencies: [createInvariantId('INV-F01')],
        preconditions: ['Automation bounds declared'],
        postconditions: ['Action within bounds', 'declaring entity logged'],
        rollback: 'Reject action; require human review',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '12_MONTHS',
        owner: 'AI Governance Team',
    },
    {
        id: createInvariantId('INV-E05'),
        statement: 'System degrades gracefully when identity authority unavailable',
        dependencies: [createInvariantId('INV-F03')],
        preconditions: ['Fallback mode configured'],
        postconditions: ['Cached credentials used', 'alert raised', 'time-limited operations'],
        rollback: 'Block new authentications until authority restored',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'MEDIUM',
        decayWindow: '12_MONTHS',
        owner: 'Identity Team',
    },
];

// ============================================================================
// EVOLUTION INVARIANTS (I01-I05) - CONSTITUTIONAL
// ============================================================================

const EVOLUTION_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-I01'),
        statement: 'All legitimacy derives from registered Decision ID',
        dependencies: [createInvariantId('INV-G01')],
        preconditions: ['Decision ID exists'],
        postconditions: ['No alternative legitimacy paths', 'all features reference Decision ID'],
        rollback: 'Remove non-compliant feature',
        enforcement: ['COMPILE_TIME', 'CODE_REVIEW'],
        criticality: 'CONSTITUTIONAL',
        decayWindow: 'NEVER',
        owner: 'Architecture Team',
    },
    {
        id: createInvariantId('INV-I02'),
        statement: 'Identity binding enforced at schema level, cannot be deprecated',
        dependencies: [createInvariantId('INV-G02'), createInvariantId('INV-F03')],
        preconditions: ['Schema includes EntityId'],
        postconditions: ['Removing EntityId breaks schema', 'no nullable identity'],
        rollback: 'Restore schema; reject breaking change',
        enforcement: ['COMPILE_TIME', 'SCHEMA_VALIDATION'],
        criticality: 'CONSTITUTIONAL',
        decayWindow: 'NEVER',
        owner: 'Architecture Team',
    },
    {
        id: createInvariantId('INV-I03'),
        statement: 'Audit views derive from core records, not auxiliary services',
        dependencies: [createInvariantId('INV-G03')],
        preconditions: ['Audit store exists'],
        postconditions: ['No external dependencies for audit', 'core records sufficient'],
        rollback: 'Remove auxiliary audit code',
        enforcement: ['CODE_REVIEW', 'ARCHITECTURE_REVIEW'],
        criticality: 'CONSTITUTIONAL',
        decayWindow: 'NEVER',
        owner: 'Audit Team',
    },
    {
        id: createInvariantId('INV-I04'),
        statement: 'System never consumes model outputs, only metadata',
        dependencies: [createInvariantId('INV-G04')],
        preconditions: [],
        postconditions: ['No inference calls', 'no model output parsing', 'metadata only'],
        rollback: 'Remove model consumption code',
        enforcement: ['COMPILE_TIME', 'CODE_REVIEW'],
        criticality: 'CONSTITUTIONAL',
        decayWindow: 'NEVER',
        owner: 'Architecture Team',
    },
    {
        id: createInvariantId('INV-I05'),
        statement: 'Versioning applies only forward; historical logic immutable',
        dependencies: [createInvariantId('INV-G05')],
        preconditions: ['Historical log preserved'],
        postconditions: ['Replay with original rules yields identical outcome'],
        rollback: 'N/A (immutable by design)',
        enforcement: ['RUNTIME_ON_DEMAND'],
        criticality: 'CONSTITUTIONAL',
        decayWindow: 'NEVER',
        owner: 'Core Team',
    },
];

// ============================================================================
// GOVERNANCE INVARIANTS (O01-O04)
// ============================================================================

const GOVERNANCE_INVARIANTS: InvariantDefinition[] = [
    {
        id: createInvariantId('INV-O01'),
        statement: 'Assumption validity is tracked and enforced',
        dependencies: [createInvariantId('INV-I05')],
        preconditions: ['Validity tracker initialized'],
        postconditions: ['Alerts before expiry', 'expired assumptions block new decisions'],
        rollback: 'Force re-verification',
        enforcement: ['RUNTIME_PERIODIC'],
        criticality: 'HIGH',
        decayWindow: '6_MONTHS',
        owner: 'Governance Team',
    },
    {
        id: createInvariantId('INV-O02'),
        statement: 'Credential compromise is detected and contained',
        dependencies: [createInvariantId('INV-F03')],
        preconditions: ['Anomaly detection active'],
        postconditions: ['Compromise detected → sessions revoked', 'audit trail preserved'],
        rollback: 'Rotate credentials; re-authenticate all sessions',
        enforcement: ['RUNTIME_CONTINUOUS'],
        criticality: 'CRITICAL',
        decayWindow: '12_MONTHS',
        owner: 'Security Team',
    },
    {
        id: createInvariantId('INV-O03'),
        statement: 'Institutional bypass pressure is logged and alertable',
        dependencies: [createInvariantId('INV-F02')],
        preconditions: ['Logging infrastructure active'],
        postconditions: ['Bypass attempts logged immutably', 'alerts raised'],
        rollback: 'N/A (append-only)',
        enforcement: ['RUNTIME_SYNC'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Governance Team',
    },
    {
        id: createInvariantId('INV-O04'),
        statement: 'Schema extensions preserve core field immutability',
        dependencies: [createInvariantId('INV-F01')],
        preconditions: ['Schema governance process defined'],
        postconditions: ['Core fields unchanged', 'extensions additive only', 'no breaking changes'],
        rollback: 'Reject breaking extension',
        enforcement: ['CODE_REVIEW', 'CI_VALIDATION'],
        criticality: 'HIGH',
        decayWindow: '24_MONTHS',
        owner: 'Architecture Team',
    },
];

// ============================================================================
// LOADER FUNCTION
// ============================================================================

export function loadAllInvariants(): void {
    const allInvariants = [
        ...FOUNDATION_INVARIANTS,
        ...VALIDATION_INVARIANTS,
        ...GUARANTEE_INVARIANTS,
        ...DETECTION_INVARIANTS,
        ...EDGE_INVARIANTS,
        ...EVOLUTION_INVARIANTS,
        ...GOVERNANCE_INVARIANTS,
    ];

    for (const invariant of allInvariants) {
        registerInvariant(invariant);
    }

    console.log(`Loaded ${allInvariants.length} invariants into registry`);
}

// ============================================================================
// EXPORT COUNTS FOR VERIFICATION
// ============================================================================

export const INVARIANT_COUNTS = {
    foundation: FOUNDATION_INVARIANTS.length,     // 5
    validation: VALIDATION_INVARIANTS.length,     // 6
    guarantees: GUARANTEE_INVARIANTS.length,      // 5
    detection: DETECTION_INVARIANTS.length,       // 5
    edge: EDGE_INVARIANTS.length,                 // 5
    evolution: EVOLUTION_INVARIANTS.length,       // 5
    governance: GOVERNANCE_INVARIANTS.length,     // 4
    total: 35,
};
