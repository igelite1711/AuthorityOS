/**
 * Authority OS — Credential Compromise Detector (O2)
 * INV-O02: Compromised credentials trigger immediate revocation scope
 * 
 * Logic:
 * - Maintains revocation list (CRL)
 * - Checks credentials against CRL
 * - Simulates "Blast Radius" calculation for compromised keys
 */

import { Credential, EntityId } from '../core/types';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface RevocationRecord {
    credentialToken: string;
    revokedAt: Date;
    reason: string;
    scope: 'SINGLE' | 'ENTITY_WIDE' | 'SYSTEM_WIDE';
}

// ============================================================================
// DETECTOR
// ============================================================================

export class CredentialRevocation {
    private revokedTokens = new Set<string>();
    private revokedEntities = new Set<EntityId>();

    /**
     * Check if a credential is revoked.
     * INV-O02: Revocation check.
     */
    isRevoked(credential: Credential): boolean {
        if (this.revokedTokens.has(credential.token)) return true;
        if (this.revokedEntities.has(credential.entityId)) return true;
        return false;
    }

    /**
     * Revoke a credential and calculate blast radius.
     */
    revoke(
        token: string,
        entityId: EntityId,
        reason: string,
        scope: 'SINGLE' | 'ENTITY_WIDE' = 'SINGLE'
    ): void {
        if (scope === 'ENTITY_WIDE') {
            this.revokedEntities.add(entityId);
        } else {
            this.revokedTokens.add(token);
        }

        // Log the compromise containment
        getAuditLog().append('SYSTEM_EVENT', {
            event: 'CREDENTIAL_REVOKED',
            entityId,
            scope,
            reason,
            timestamp: new Date().toISOString(),
            action: 'COMPROMISE_CONTAINED',
        });
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: CredentialRevocation | null = null;

export function getCredentialRevocation(): CredentialRevocation {
    if (!instance) {
        instance = new CredentialRevocation();
    }
    return instance;
}
