/**
 * Authority OS — Audit Readiness (G3)
 * INV-G03: System state is continuously audit-ready from core logs
 * 
 * Guarantees:
 * - Core Derivation: Audit views derive ONLY from immutable logs
 * - Compliance Mapping: Logs map to specific framework controls
 * - Immutable Access: Read-only access to historical states
 */

import { getDecisionLog, getAuditLog, LogEntry } from '../core/immutable-log';
import { FrameworkId } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface AuditView {
    generatedAt: Date;
    scope: AuditScope;
    entries: LogEntry[];
    complianceMap: ComplianceControlMap;
    integrityHash: string;
}

export interface AuditScope {
    startTime?: Date;
    endTime?: Date;
    entityId?: string;
    decisionId?: string;
}

export interface ComplianceControlMap {
    [frameworkId: string]: {
        [controlId: string]: LogEntry[];
    };
}

// ============================================================================
// AUDIT ENGINE
// ============================================================================

export class AuditReadiness {
    /**
     * Generate an audit view from core logs.
     * INV-G03: Core Derivation.
     */
    generateAuditView(scope: AuditScope): AuditView {
        const decisionLog = getDecisionLog();
        const auditLog = getAuditLog();

        // 1. Fetch relevant entries
        // Retrieve ALL and filter in memory to ensure completeness (Core Derivation)
        // We do NOT fetch from any external DB or mutable store.
        const allEntries = [
            ...decisionLog.export(),
            ...auditLog.export(),
        ].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        const filteredEntries = allEntries.filter(entry => {
            if (scope.startTime && entry.timestamp < scope.startTime) return false;
            if (scope.endTime && entry.timestamp > scope.endTime) return false;

            const payload = entry.payload as any;
            if (scope.entityId && payload.entityId !== scope.entityId && payload.reviewerId !== scope.entityId) return false;
            if (scope.decisionId && payload.decisionId !== scope.decisionId) return false;

            return true;
        });

        // 2. Map to Compliance Controls
        const complianceMap = this.mapToControls(filteredEntries);

        // 3. Compute Integrity Hash of the View
        // This ensures that the view itself hasn't been tampered with after generation
        const integrityHash = this.computeViewHash(filteredEntries);

        return {
            generatedAt: new Date(),
            scope,
            entries: filteredEntries,
            complianceMap,
            integrityHash,
        };
    }

    /**
     * Map log entries to generic compliance controls.
     */
    private mapToControls(entries: LogEntry[]): ComplianceControlMap {
        // Simplified mapping logic
        const map: ComplianceControlMap = {
            'GDPR': {
                'Article-22': [], // Auto-decision making
                'Article-5': [], // Accountability
            },
            'SOC2': {
                'CC1.3': [], // Management oversight
                'CC5.2': [], // Access control
            },
        };

        for (const entry of entries) {
            const payload = entry.payload as any;

            if (entry.entryType === 'DECISION_REGISTERED') {
                map['GDPR']['Article-22'].push(entry);
            }
            if (entry.entryType === 'REVIEW_SUBMITTED' || entry.entryType === 'LEGITIMACY_GRANTED') {
                map['GDPR']['Article-5'].push(entry);
                map['SOC2']['CC1.3'].push(entry);
            }
            if (entry.entryType === 'SESSION_INVALIDATED') {
                map['SOC2']['CC5.2'].push(entry);
            }
        }

        return map;
    }

    private computeViewHash(entries: LogEntry[]): string {
        const crypto = require('crypto');
        const hash = crypto.createHash('sha256');
        for (const entry of entries) {
            hash.update(entry.entryHash);
        }
        return hash.digest('hex');
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let auditInstance: AuditReadiness | null = null;

export function getAuditReadiness(): AuditReadiness {
    if (!auditInstance) {
        auditInstance = new AuditReadiness();
    }
    return auditInstance;
}
