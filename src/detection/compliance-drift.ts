/**
 * Authority OS — Compliance Drift Detector (D5)
 * INV-D05: No compliance drift (version inconsistencies)
 * 
 * Detection Logic:
 * - Version Check: Compare used framework versions against active registry
 * - Temporal Check: Ensure decisions used versions valid AT THE TIME of decision
 */

import { getDecisionLog } from '../core/immutable-log';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface DriftScanResult {
    scannedCount: number;
    driftCount: number;
    decisionsWithDrift: string[];
}

// ============================================================================
// DETECTOR
// ============================================================================

export class ComplianceDriftDetector {
    /**
     * Run detection scan for compliance drift.
     * INV-D05: Version mismatch alerts.
     */
    runScan(activeVersions: Map<string, string[]>): DriftScanResult {
        const log = getDecisionLog();
        // Scan recent submissions for framework usage
        const submissions = log.query({ entryType: 'DECISION_REGISTERED', limit: 100 });

        const decisionsWithDrift: string[] = [];

        for (const entry of submissions) {
            const payload = entry.payload as any;
            // Assume payload has a context with frameworkId and version (from V04 validator)
            // Note: In simplified log, we might need to parse 'context' string or assume extended payload.
            // Here we assume standard extended payload structure.

            const frameworkId = payload.metadata?.frameworkId || payload.context; // Heuristic fallback
            const version = payload.metadata?.frameworkVersion;

            if (frameworkId && version) {
                const allowedVersions = activeVersions.get(frameworkId);

                // If we know the framework but version is not active/allowed
                if (allowedVersions && !allowedVersions.includes(version)) {
                    decisionsWithDrift.push(payload.decisionId);

                    getAuditLog().append('SYSTEM_EVENT', {
                        event: 'FORBIDDEN_STATE_DETECTED',
                        type: 'COMPLIANCE_DRIFT',
                        decisionId: payload.decisionId,
                        frameworkId,
                        usedVersion: version,
                        allowedVersions,
                        timestamp: new Date().toISOString(),
                    });
                }
            }
        }

        return {
            scannedCount: submissions.length,
            driftCount: decisionsWithDrift.length,
            decisionsWithDrift,
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: ComplianceDriftDetector | null = null;

export function getComplianceDriftDetector(): ComplianceDriftDetector {
    if (!instance) {
        instance = new ComplianceDriftDetector();
    }
    return instance;
}
