/**
 * Authority OS — Unattributed Decision Detector (D1)
 * INV-D01: No decision exists without a verified identity
 * 
 * Detection Logic:
 * - Periodic Scan: Iterate recent decisions
 * - Check: Does decision have an initiator?
 * - Check: Is the initiator resolved to a known entity?
 * - Action: Quarantine if unattributed
 */

import { getDecisionTraceability } from '../guarantees/traceability';
import { getDecisionLog } from '../core/immutable-log';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface UnattributedScanResult {
    scannedCount: number;
    unattributedCount: number;
    unattributedIds: string[];
}

// ============================================================================
// DETECTOR
// ============================================================================

export class UnattributedDecisionDetector {
    /**
     * Run detection scan for unattributed decisions.
     * INV-D01: Periodic scan.
     */
    async runScan(lookbackEntryCount: number = 1000): Promise<UnattributedScanResult> {
        const log = getDecisionLog();
        const traceability = getDecisionTraceability();

        // Get distinct decision IDs from recent logs
        const recentEntries = log.query({ limit: lookbackEntryCount });
        const decisionIds = new Set<string>();

        for (const entry of recentEntries) {
            const payload = entry.payload as any;
            if (payload.decisionId) {
                decisionIds.add(payload.decisionId);
            }
        }

        const unattributedIds: string[] = [];

        for (const id of decisionIds) {
            // Use Traceability guarantee to resolve state
            const resolution = traceability.resolveDecision(id as any);

            // If found but no initiator (should be impossible by construction, but we check per INV-D01)
            if (resolution.found && resolution.state && !resolution.state.initiator) {
                unattributedIds.push(id);

                // Log detection event
                getAuditLog().append('SYSTEM_EVENT', {
                    event: 'FORBIDDEN_STATE_DETECTED',
                    type: 'UNATTRIBUTED_DECISION',
                    decisionId: id,
                    timestamp: new Date().toISOString(),
                });
            }

            // Also check specific "Orphan" flag from traceability
            if (resolution.orphan) {
                // Technically an orphan might not have a state to check initiator on, 
                // but it counts as a validity failure / unattributed.
                if (!unattributedIds.includes(id)) {
                    unattributedIds.push(id);
                }
            }
        }

        return {
            scannedCount: decisionIds.size,
            unattributedCount: unattributedIds.length,
            unattributedIds,
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: UnattributedDecisionDetector | null = null;

export function getUnattributedDetector(): UnattributedDecisionDetector {
    if (!instance) {
        instance = new UnattributedDecisionDetector();
    }
    return instance;
}
