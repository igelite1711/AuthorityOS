/**
 * Authority OS — Illegitimate Approval Detector (D3)
 * INV-D03: No approval without valid authorization
 * 
 * Detection Logic:
 * - Re-verify Accountability: Run INV-G02 checks on approved decisions
 * - Role Audit: Ensure reviewers had valid roles AT TIME of review
 */

import { getDecisionLog } from '../core/immutable-log';
import { getAuditLog } from '../core/immutable-log';
import { getAccountability } from '../guarantees/accountability';
import { RiskLevel } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface ApprovalScanResult {
    scannedCount: number;
    illegitimateCount: number;
    illegitimateIds: string[];
}

// ============================================================================
// DETECTOR
// ============================================================================

export class IllegitimateApprovalDetector {
    /**
     * Run detection scan for illegitimate approvals.
     * INV-D03: Post-hoc audits.
     */
    async runScan(options: { limit: number } = { limit: 100 }): Promise<ApprovalScanResult> {
        const log = getDecisionLog();
        const accountability = getAccountability();

        // Find decisions that reached 'LEGITIMACY_GRANTED' or 'APPROVED'
        // We scan recent grants.
        const grants = log.query({ entryType: 'LEGITIMACY_GRANTED', limit: options.limit });

        const illegitimateIds: string[] = [];

        for (const grant of grants) {
            const payload = grant.payload as any;
            const decisionId = payload.decisionId;

            // We need to know the risk level to verify accountability.
            // In a real system, we look up the Decision Registration to get risk level.
            // Here, we'll fetch the registration event.
            // Optimization: In production, this would be indexed.
            const registrationEntry = log.query().find(e =>
                e.entryType === 'DECISION_REGISTERED' && (e.payload as any).decisionId === decisionId
            );

            // Default to HIGH if unknown (conservative)
            const riskLevel: RiskLevel = registrationEntry
                ? (registrationEntry.payload as any).riskClassification
                : 'HIGH';

            // Re-run Accountability Check
            const verification = await accountability.verifyAccountability(decisionId, riskLevel);

            if (!verification.satisfied) {
                illegitimateIds.push(decisionId);

                getAuditLog().append('SYSTEM_EVENT', {
                    event: 'FORBIDDEN_STATE_DETECTED',
                    type: 'ILLEGITIMATE_APPROVAL',
                    decisionId: decisionId,
                    deficiencies: verification.deficiencies,
                    timestamp: new Date().toISOString(),
                });
            }
        }

        return {
            scannedCount: grants.length,
            illegitimateCount: illegitimateIds.length,
            illegitimateIds,
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: IllegitimateApprovalDetector | null = null;

export function getIllegitimateApprovalDetector(): IllegitimateApprovalDetector {
    if (!instance) {
        instance = new IllegitimateApprovalDetector();
    }
    return instance;
}
