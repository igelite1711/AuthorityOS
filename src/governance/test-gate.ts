/**
 * Authority OS — Verification Gate Test Runner
 * 
 * Demonstrates the INVARIANTS_VERIFIED gate in action.
 */

import { loadAllInvariants, INVARIANT_COUNTS } from './invariant-loader';
import {
    canVerifyInvariants,
    requireInvariantsVerified,
    formatGateStatus,
    verifyDAG,
    detectConflicts,
    calculateHealthScore,
    getCriticalPathNodes,
} from './verification-gate';
import { TransitionBlockedError } from '../core/types';

async function runVerificationGate(): Promise<void> {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('               AUTHORITY OS — VERIFICATION GATE                 ');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Step 1: Load all invariants
    console.log('Step 1: Loading invariants...');
    loadAllInvariants();
    console.log(`  ✓ Loaded ${INVARIANT_COUNTS.total} invariants\n`);

    // Step 2: Verify DAG
    console.log('Step 2: Verifying DAG (cycle detection)...');
    const dagResult = verifyDAG();
    console.log(`  ✓ DAG is acyclic: ${dagResult.isAcyclic}`);
    console.log(`  ✓ Topological order: ${dagResult.topologicalOrder.length} levels\n`);

    // Step 3: Detect conflicts
    console.log('Step 3: Detecting conflicts...');
    const conflictResult = detectConflicts();
    console.log(`  ✓ Conflicts resolved: ${conflictResult.resolved}`);
    if (conflictResult.conflicts.length > 0) {
        console.log(`  ⚠ Conflicts found:`);
        conflictResult.conflicts.forEach((c) => console.log(`    - ${c}`));
    }
    console.log('');

    // Step 4: Calculate health score
    console.log('Step 4: Calculating health score...');
    const healthScore = calculateHealthScore();
    console.log(`  ✓ Structure score: ${healthScore.structureScore}%`);
    console.log(`  ✓ Enforcement score: ${healthScore.enforcementScore}%`);
    console.log(`  ✓ Rollback score: ${healthScore.rollbackScore}%`);
    console.log(`  ✓ Decay score: ${healthScore.decayScore}%`);
    console.log(`  ✓ TOTAL HEALTH SCORE: ${healthScore.totalScore}%\n`);

    // Step 5: Identify critical path nodes
    console.log('Step 5: Identifying critical path nodes (high blast radius)...');
    const criticalNodes = getCriticalPathNodes();
    if (criticalNodes.length > 0) {
        console.log(`  ⚠ Critical nodes (>50% blast radius):`);
        criticalNodes.forEach((n) => console.log(`    - ${n}`));
    } else {
        console.log('  ✓ No nodes with >50% blast radius');
    }
    console.log('');

    // Step 6: Run full gate check
    console.log('Step 6: Running INVARIANTS_VERIFIED gate check...\n');
    const gateResult = await canVerifyInvariants();
    console.log(formatGateStatus(gateResult));
    console.log('');

    // Step 7: Attempt transition (will throw if gate fails)
    console.log('Step 7: Attempting transition with requireInvariantsVerified()...');
    try {
        await requireInvariantsVerified();
        console.log('  ✓ TRANSITION ALLOWED — All invariants verified!\n');
    } catch (error) {
        if (error instanceof TransitionBlockedError) {
            console.log(`  ✗ TRANSITION BLOCKED — ${error.message}\n`);
            console.log('  Failed invariants:');
            error.failedInvariants.forEach((id) => console.log(`    - ${id}`));
            console.log('');
        } else {
            throw error;
        }
    }

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('                    VERIFICATION COMPLETE                       ');
    console.log('═══════════════════════════════════════════════════════════════');
}

// Run if executed directly
runVerificationGate().catch(console.error);
