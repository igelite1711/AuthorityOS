/**
 * Authority OS — Bypass Pressure Logger (O3)
 * INV-O03: Operational bypasses must be logged as "Pressure" not "Exception"
 * 
 * Logic:
 * - Logs attempts to bypass gates or use emergency modes
 * - Categorizes accumulated pressure for governance review
 */

import { getAuditLog } from '../core/immutable-log';
import { EntityId } from '../core/types';

// ============================================================================
// LOGGER
// ============================================================================

export class BypassMonitor {
    /**
     * Log an operational bypass attempt or pressure event.
     * INV-O03: Pressure logging.
     */
    logPressure(
        type: 'EMERGENCY_ACCESS' | 'SLA_BREACH' | 'TIER_BYPASS' | 'FALLBACK_USE',
        entityId: EntityId,
        details: Record<string, any>
    ): void {
        getAuditLog().append('SYSTEM_EVENT', {
            event: 'GOVERNANCE_PRESSURE',
            type,
            entityId,
            details,
            timestamp: new Date().toISOString(),
            // Explicitly noting this is a BYPASS that accumulates pressure
            isBypass: true,
        });
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: BypassMonitor | null = null;

export function getBypassMonitor(): BypassMonitor {
    if (!instance) {
        instance = new BypassMonitor();
    }
    return instance;
}
