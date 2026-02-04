/**
 * Authority OS — Retroactive Modification Detector (D4)
 * INV-D04: No retroactive modification of state
 * 
 * Detection Logic:
 * - Hash Chain Verification: Verify ImmutableLog internal integrity
 * - Snapshot Comparison: Compare current state hash against periodic snapshots (simulated)
 */

import { getDecisionLog, getAuditLog, LogVerificationResult } from '../core/immutable-log';

// ============================================================================
// DETECTOR
// ============================================================================

export class RetroactiveModificationDetector {
    /**
     * Run detection for log tampering.
     * INV-D04: Hash mismatch / append-only verification.
     */
    detectTampering(): LogVerificationResult {
        const log = getDecisionLog();
        const result = log.verifyChain();

        if (!result.valid) {
            getAuditLog().append('SYSTEM_EVENT', {
                event: 'FORBIDDEN_STATE_DETECTED',
                type: 'RETROACTIVE_MODIFICATION',
                severity: 'CRITICAL',
                entryIndex: result.corruptedAt,
                message: result.message,
                timestamp: new Date().toISOString(),
            });
        }

        return result;
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: RetroactiveModificationDetector | null = null;

export function getRetroactiveModificationDetector(): RetroactiveModificationDetector {
    if (!instance) {
        instance = new RetroactiveModificationDetector();
    }
    return instance;
}
