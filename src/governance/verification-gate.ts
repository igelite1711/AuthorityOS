/**
 * Authority OS — Verification Gate
 * 
 * Implements INVARIANTS_VERIFIED gate logic:
 * - DAG acyclicity check
 * - Conflict detection
 * - Health score calculation
 * - Transition blocking on failure
 * 
 * INV-O01: Verification Window Tracking
 */

import {
    InvariantId,
    InvariantDefinition,
    InvariantCheckResult,
    VerificationGateResult,
    TransitionBlockedError,
    Criticality,
    createInvariantId,
} from '../core/types';

// ============================================================================
// INVARIANT REGISTRY
// ============================================================================

const invariantRegistry: Map<InvariantId, InvariantDefinition> = new Map();

export function registerInvariant(invariant: InvariantDefinition): void {
    invariantRegistry.set(invariant.id, invariant);
}

export function getInvariant(id: InvariantId): InvariantDefinition | undefined {
    return invariantRegistry.get(id);
}

export function getAllInvariants(): readonly InvariantDefinition[] {
    return Array.from(invariantRegistry.values());
}

// ============================================================================
// DAG VERIFICATION (Kahn's Algorithm)
// ============================================================================

interface DAGVerificationResult {
    readonly isAcyclic: boolean;
    readonly topologicalOrder: readonly InvariantId[];
    readonly cycleNodes: readonly InvariantId[];
}

export function verifyDAG(): DAGVerificationResult {
    const invariants = getAllInvariants();
    const inDegree = new Map<InvariantId, number>();
    const adjacency = new Map<InvariantId, InvariantId[]>();

    // Initialize
    for (const inv of invariants) {
        inDegree.set(inv.id, 0);
        adjacency.set(inv.id, []);
    }

    // Build graph
    for (const inv of invariants) {
        for (const dep of inv.dependencies) {
            const neighbors = adjacency.get(dep);
            if (neighbors) {
                neighbors.push(inv.id);
            }
            inDegree.set(inv.id, (inDegree.get(inv.id) || 0) + 1);
        }
    }

    // Kahn's algorithm
    const queue: InvariantId[] = [];
    const topologicalOrder: InvariantId[] = [];

    for (const [id, degree] of inDegree.entries()) {
        if (degree === 0) {
            queue.push(id);
        }
    }

    while (queue.length > 0) {
        const current = queue.shift()!;
        topologicalOrder.push(current);

        const neighbors = adjacency.get(current) || [];
        for (const neighbor of neighbors) {
            const newDegree = (inDegree.get(neighbor) || 0) - 1;
            inDegree.set(neighbor, newDegree);
            if (newDegree === 0) {
                queue.push(neighbor);
            }
        }
    }

    const isAcyclic = topologicalOrder.length === invariants.length;
    const cycleNodes = isAcyclic
        ? []
        : invariants
            .filter((inv) => !topologicalOrder.includes(inv.id))
            .map((inv) => inv.id);

    return {
        isAcyclic,
        topologicalOrder,
        cycleNodes,
    };
}

// ============================================================================
// BLAST RADIUS CALCULATION
// ============================================================================

export function calculateBlastRadius(invariantId: InvariantId): number {
    const visited = new Set<InvariantId>();
    const queue: InvariantId[] = [invariantId];

    while (queue.length > 0) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);

        // Find all invariants that depend on current
        for (const inv of getAllInvariants()) {
            if (inv.dependencies.includes(current) && !visited.has(inv.id)) {
                queue.push(inv.id);
            }
        }
    }

    // Exclude self from blast radius
    return visited.size - 1;
}

export function getCriticalPathNodes(): readonly InvariantId[] {
    const invariants = getAllInvariants();
    const blastRadii: Array<{ id: InvariantId; radius: number }> = [];

    for (const inv of invariants) {
        blastRadii.push({
            id: inv.id,
            radius: calculateBlastRadius(inv.id),
        });
    }

    // Return nodes with blast radius > 50% of total invariants
    const threshold = invariants.length * 0.5;
    return blastRadii
        .filter((br) => br.radius >= threshold)
        .sort((a, b) => b.radius - a.radius)
        .map((br) => br.id);
}

// ============================================================================
// CONFLICT DETECTION
// ============================================================================

interface ConflictCheckResult {
    readonly resolved: boolean;
    readonly conflicts: readonly string[];
}

export function detectConflicts(): ConflictCheckResult {
    const conflicts: string[] = [];
    const invariants = getAllInvariants();

    // Check for duplicate IDs
    const seen = new Set<string>();
    for (const inv of invariants) {
        if (seen.has(inv.id)) {
            conflicts.push(`Duplicate invariant ID: ${inv.id}`);
        }
        seen.add(inv.id);
    }

    // Check for missing dependencies
    for (const inv of invariants) {
        for (const dep of inv.dependencies) {
            if (!invariantRegistry.has(dep)) {
                conflicts.push(`Missing dependency: ${inv.id} requires ${dep}`);
            }
        }
    }

    // Check for self-referential dependencies
    for (const inv of invariants) {
        if (inv.dependencies.includes(inv.id)) {
            conflicts.push(`Self-referential dependency: ${inv.id}`);
        }
    }

    return {
        resolved: conflicts.length === 0,
        conflicts,
    };
}

// ============================================================================
// HEALTH SCORE CALCULATION
// ============================================================================

interface HealthScoreBreakdown {
    readonly structureScore: number;      // DAG + conflicts
    readonly enforcementScore: number;    // % with enforcement defined
    readonly rollbackScore: number;       // % with rollback defined
    readonly decayScore: number;          // % with decay defined
    readonly totalScore: number;
}

export function calculateHealthScore(): HealthScoreBreakdown {
    const invariants = getAllInvariants();
    const total = invariants.length;

    if (total === 0) {
        return {
            structureScore: 0,
            enforcementScore: 0,
            rollbackScore: 0,
            decayScore: 0,
            totalScore: 0,
        };
    }

    // Structure score (DAG + conflicts)
    const dagResult = verifyDAG();
    const conflictResult = detectConflicts();
    const structureScore = (dagResult.isAcyclic && conflictResult.resolved) ? 100 : 0;

    // Enforcement score
    const withEnforcement = invariants.filter(
        (inv) => inv.enforcement && inv.enforcement.length > 0
    ).length;
    const enforcementScore = (withEnforcement / total) * 100;

    // Rollback score
    const withRollback = invariants.filter(
        (inv) => inv.rollback && inv.rollback.trim() !== ''
    ).length;
    const rollbackScore = (withRollback / total) * 100;

    // Decay score
    const withDecay = invariants.filter(
        (inv) => inv.decayWindow !== undefined
    ).length;
    const decayScore = (withDecay / total) * 100;

    // Weighted total
    const totalScore =
        structureScore * 0.25 +
        enforcementScore * 0.25 +
        rollbackScore * 0.25 +
        decayScore * 0.25;

    return {
        structureScore,
        enforcementScore,
        rollbackScore,
        decayScore,
        totalScore,
    };
}

// ============================================================================
// INVARIANT CHECK RUNNER
// ============================================================================

type InvariantChecker = (invariant: InvariantDefinition) => Promise<boolean>;

const invariantCheckers: Map<InvariantId, InvariantChecker> = new Map();

export function registerInvariantChecker(
    invariantId: InvariantId,
    checker: InvariantChecker
): void {
    invariantCheckers.set(invariantId, checker);
}

async function runInvariantCheck(
    invariant: InvariantDefinition
): Promise<InvariantCheckResult> {
    const checker = invariantCheckers.get(invariant.id);

    if (!checker) {
        // If no checker registered, assume static verification (e.g., COMPILE_TIME)
        return {
            invariantId: invariant.id,
            passed: true,
            timestamp: new Date(),
            message: 'No runtime checker registered (static enforcement)',
        };
    }

    try {
        const passed = await checker(invariant);
        return {
            invariantId: invariant.id,
            passed,
            timestamp: new Date(),
            blastRadius: calculateBlastRadius(invariant.id),
        };
    } catch (error) {
        return {
            invariantId: invariant.id,
            passed: false,
            timestamp: new Date(),
            message: error instanceof Error ? error.message : String(error),
            blastRadius: calculateBlastRadius(invariant.id),
        };
    }
}

// ============================================================================
// VERIFICATION GATE
// ============================================================================

const HEALTH_SCORE_THRESHOLD = 90;

export async function canVerifyInvariants(): Promise<VerificationGateResult> {
    const dagResult = verifyDAG();
    const conflictResult = detectConflicts();
    const healthBreakdown = calculateHealthScore();
    const criticalPathNodes = getCriticalPathNodes();

    // Run all invariant checks
    const invariants = getAllInvariants();
    const checkResults = await Promise.all(
        invariants.map((inv) => runInvariantCheck(inv))
    );

    const failedInvariants = checkResults
        .filter((r) => !r.passed)
        .map((r) => r.invariantId);

    const passed =
        dagResult.isAcyclic &&
        conflictResult.resolved &&
        failedInvariants.length === 0 &&
        healthBreakdown.totalScore >= HEALTH_SCORE_THRESHOLD;

    return {
        passed,
        timestamp: new Date(),
        healthScore: healthBreakdown.totalScore,
        dagAcyclic: dagResult.isAcyclic,
        conflictsResolved: conflictResult.resolved,
        enforcementCoverage: healthBreakdown.enforcementScore,
        rollbackCoverage: healthBreakdown.rollbackScore,
        decayCoverage: healthBreakdown.decayScore,
        failedInvariants,
        criticalPathNodes,
    };
}

// ============================================================================
// TRANSITION GATE (Blocks on Failure)
// ============================================================================

export async function requireInvariantsVerified(): Promise<VerificationGateResult> {
    const result = await canVerifyInvariants();

    if (!result.passed) {
        throw new TransitionBlockedError(result, result.failedInvariants);
    }

    return result;
}

// ============================================================================
// GATE STATUS FORMATTER (for logging/display)
// ============================================================================

export function formatGateStatus(result: VerificationGateResult): string {
    const lines = [
        '┌─────────────────────────────────────────────────────────────┐',
        `│        INVARIANTS_VERIFIED: ${result.passed ? 'TRUE ' : 'FALSE'}                          │`,
        '├─────────────────────────────────────────────────────────────┤',
        `│  ${result.dagAcyclic ? '✅' : '❌'} DAG is acyclic                                        │`,
        `│  ${result.conflictsResolved ? '✅' : '❌'} No unresolved conflicts                               │`,
        `│  ${result.enforcementCoverage === 100 ? '✅' : '❌'} Enforcement coverage: ${result.enforcementCoverage.toFixed(1)}%                        │`,
        `│  ${result.rollbackCoverage === 100 ? '✅' : '❌'} Rollback coverage: ${result.rollbackCoverage.toFixed(1)}%                           │`,
        `│  ${result.decayCoverage === 100 ? '✅' : '❌'} Decay window coverage: ${result.decayCoverage.toFixed(1)}%                       │`,
        `│  ${result.healthScore >= 90 ? '✅' : '❌'} Health score: ${result.healthScore.toFixed(1)}%                               │`,
        '└─────────────────────────────────────────────────────────────┘',
    ];

    if (result.failedInvariants.length > 0) {
        lines.push('');
        lines.push('Failed Invariants:');
        for (const id of result.failedInvariants) {
            lines.push(`  ❌ ${id}`);
        }
    }

    if (result.criticalPathNodes.length > 0) {
        lines.push('');
        lines.push('Critical Path Nodes (high blast radius):');
        for (const id of result.criticalPathNodes) {
            lines.push(`  ⚠️  ${id}`);
        }
    }

    return lines.join('\n');
}
