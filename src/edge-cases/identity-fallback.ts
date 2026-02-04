/**
 * Authority OS — Identity Fallback Controller (E5)
 * INV-E05: Manage "Hidden Dependency" failure via controlled fallback
 * 
 * Logic:
 * - Monitor Identity Authority availability
 * - Enforce fallback limits (duration, scope)
 * - Block operations if fallback expires
 */

import { getIdentityAuthority } from '../core/identity';

// ============================================================================
// CONTROLLER
// ============================================================================

export class IdentityFallbackController {
    /**
     * Check if operation is allowed under current identity state.
     * INV-E05: Fallback enforcement.
     */
    checkStatus(): { allowed: boolean; message?: string } {
        const authority = getIdentityAuthority();
        const status = authority.getFallbackStatus();

        if (!status.active) {
            return { allowed: true };
        }

        // In fallback mode
        if (status.remainingMs !== null && status.remainingMs <= 0) {
            return {
                allowed: false,
                message: 'Identity fallback mode expired. Re-authentication required.',
            };
        }

        // Ideally, we might restrict HIGH/CRITICAL actions during fallback
        // For now, we allow but warn (handled by IdentityAuthority warnings)

        return { allowed: true, message: 'Operating in fallback mode' };
    }

    /**
     * Determine effective risk level for fallback.
     * Downgrade trust during outages if needed.
     */
    getEffectiveTrustLevel(): 'NORMAL' | 'DEGRADED' {
        const authority = getIdentityAuthority();
        return authority.getFallbackStatus().active ? 'DEGRADED' : 'NORMAL';
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: IdentityFallbackController | null = null;

export function getIdentityFallbackController(): IdentityFallbackController {
    if (!instance) {
        instance = new IdentityFallbackController();
    }
    return instance;
}
