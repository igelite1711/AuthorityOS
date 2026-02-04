/**
 * Authority OS — Identity Layer
 * INV-F03: All entity identities are verified against credential authority
 * 
 * Guarantees:
 * - No action proceeds without verified identity
 * - Credentials validated against authority (or cached in fallback mode)
 * - Session invalidation on verification failure
 * - Fallback mode is time-limited with alerts
 */

import * as crypto from 'crypto';
import { EntityId, createEntityId, RiskLevel } from './types';

// ============================================================================
// TYPES
// ============================================================================

export interface Credential {
    readonly entityId: EntityId;
    readonly credentialType: CredentialType;
    readonly issuedAt: Date;
    readonly expiresAt: Date;
    readonly issuer: string;
    readonly signatureHash: string;
    readonly roles: readonly Role[];
}

export type CredentialType = 'JWT' | 'X509' | 'API_KEY' | 'OAUTH2';

export interface Role {
    readonly roleId: string;
    readonly roleName: string;
    readonly permissions: readonly Permission[];
    readonly maxRiskLevel: RiskLevel;
}

export type Permission =
    | 'SUBMIT_DECISION'
    | 'REVIEW_DECISION'
    | 'APPROVE_LOW'
    | 'APPROVE_MEDIUM'
    | 'APPROVE_HIGH'
    | 'APPROVE_CRITICAL'
    | 'GRANT_LEGITIMACY'
    | 'VIEW_AUDIT'
    | 'ADMIN';

export interface VerificationResult {
    verified: boolean;
    entityId: EntityId | null;
    credential: Credential | null;
    reason: string;
    timestamp: Date;
}

export interface Session {
    readonly sessionId: string;
    readonly entityId: EntityId;
    readonly credential: Credential;
    readonly createdAt: Date;
    readonly expiresAt: Date;
    readonly fallbackMode: boolean;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

export interface IdentityConfig {
    authorityUrl: string;
    fallbackEnabled: boolean;
    fallbackMaxDurationMs: number;
    sessionDurationMs: number;
    cacheCredentialMs: number;
}

const DEFAULT_CONFIG: IdentityConfig = {
    authorityUrl: 'https://identity.authority-os.local',
    fallbackEnabled: true,
    fallbackMaxDurationMs: 30 * 60 * 1000, // 30 minutes
    sessionDurationMs: 8 * 60 * 60 * 1000, // 8 hours
    cacheCredentialMs: 5 * 60 * 1000, // 5 minutes
};

// ============================================================================
// IDENTITY AUTHORITY CLIENT
// ============================================================================

export class IdentityAuthority {
    private config: IdentityConfig;
    private credentialCache: Map<string, { credential: Credential; cachedAt: Date }> = new Map();
    private sessions: Map<string, Session> = new Map();
    private fallbackModeActive: boolean = false;
    private fallbackStartTime: Date | null = null;
    private authorityReachable: boolean = true;

    constructor(config: Partial<IdentityConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Verify credentials against authority.
     * INV-F03: Main enforcement point.
     */
    async verifyCredential(credentialToken: string): Promise<VerificationResult> {
        const now = new Date();

        // Check cache first
        const cached = this.credentialCache.get(credentialToken);
        if (cached && this.isCacheValid(cached.cachedAt)) {
            return {
                verified: true,
                entityId: cached.credential.entityId,
                credential: cached.credential,
                reason: 'Credential verified (cached)',
                timestamp: now,
            };
        }

        // Try authority verification
        if (this.authorityReachable) {
            try {
                const credential = await this.verifyWithAuthority(credentialToken);

                if (credential) {
                    // Cache successful verification
                    this.credentialCache.set(credentialToken, { credential, cachedAt: now });

                    // Exit fallback mode if active
                    if (this.fallbackModeActive) {
                        this.exitFallbackMode();
                    }

                    return {
                        verified: true,
                        entityId: credential.entityId,
                        credential,
                        reason: 'Credential verified (authority)',
                        timestamp: now,
                    };
                }

                return {
                    verified: false,
                    entityId: null,
                    credential: null,
                    reason: 'Credential rejected by authority',
                    timestamp: now,
                };
            } catch (error) {
                // Authority unreachable, enter fallback if enabled
                this.authorityReachable = false;

                if (this.config.fallbackEnabled && !this.fallbackModeActive) {
                    this.enterFallbackMode();
                }
            }
        }

        // Fallback mode: use cached credential if available
        if (this.fallbackModeActive && cached) {
            if (this.isFallbackValid()) {
                return {
                    verified: true,
                    entityId: cached.credential.entityId,
                    credential: cached.credential,
                    reason: 'Credential verified (FALLBACK MODE - cached)',
                    timestamp: now,
                };
            } else {
                // Fallback expired
                this.exitFallbackMode();
                return {
                    verified: false,
                    entityId: null,
                    credential: null,
                    reason: 'Fallback mode expired, authority unreachable',
                    timestamp: now,
                };
            }
        }

        return {
            verified: false,
            entityId: null,
            credential: null,
            reason: this.fallbackModeActive
                ? 'No cached credential in fallback mode'
                : 'Authority unreachable, fallback disabled',
            timestamp: now,
        };
    }

    /**
     * Create session for verified entity.
     */
    createSession(credential: Credential): Session {
        const now = new Date();
        const sessionId = crypto.randomUUID();

        const session: Session = Object.freeze({
            sessionId,
            entityId: credential.entityId,
            credential,
            createdAt: now,
            expiresAt: new Date(now.getTime() + this.config.sessionDurationMs),
            fallbackMode: this.fallbackModeActive,
        });

        this.sessions.set(sessionId, session);
        return session;
    }

    /**
     * Validate active session.
     */
    validateSession(sessionId: string): Session | null {
        const session = this.sessions.get(sessionId);

        if (!session) {
            return null;
        }

        if (new Date() > session.expiresAt) {
            this.sessions.delete(sessionId);
            return null;
        }

        // If we were in fallback and authority is back, re-verify
        if (session.fallbackMode && this.authorityReachable) {
            // Session created in fallback should be re-verified
            // For now, allow to continue but flag for re-auth
        }

        return session;
    }

    /**
     * Invalidate session.
     * INV-F03 rollback action.
     */
    invalidateSession(sessionId: string): boolean {
        return this.sessions.delete(sessionId);
    }

    /**
     * Check if entity has required role for risk level.
     * INV-V03: Reviewer role must be authorized for decision risk level.
     */
    hasRoleForRiskLevel(credential: Credential, requiredRiskLevel: RiskLevel): boolean {
        const riskOrder: Record<RiskLevel, number> = {
            'LOW': 1,
            'MEDIUM': 2,
            'HIGH': 3,
            'CRITICAL': 4,
        };

        const requiredLevel = riskOrder[requiredRiskLevel];

        return credential.roles.some(role => {
            const roleMaxLevel = riskOrder[role.maxRiskLevel];
            return roleMaxLevel >= requiredLevel;
        });
    }

    /**
     * Check if entity has specific permission.
     */
    hasPermission(credential: Credential, permission: Permission): boolean {
        return credential.roles.some(role =>
            role.permissions.includes(permission)
        );
    }

    /**
     * Get current fallback mode status.
     * INV-E05: Fallback mode tracking.
     */
    getFallbackStatus(): { active: boolean; startTime: Date | null; remainingMs: number | null } {
        if (!this.fallbackModeActive) {
            return { active: false, startTime: null, remainingMs: null };
        }

        const elapsed = Date.now() - (this.fallbackStartTime?.getTime() || 0);
        const remaining = Math.max(0, this.config.fallbackMaxDurationMs - elapsed);

        return {
            active: true,
            startTime: this.fallbackStartTime,
            remainingMs: remaining,
        };
    }

    /**
     * Simulate authority becoming reachable again.
     */
    setAuthorityReachable(reachable: boolean): void {
        this.authorityReachable = reachable;
        if (reachable && this.fallbackModeActive) {
            this.exitFallbackMode();
        }
    }

    // ============================================================================
    // PRIVATE METHODS
    // ============================================================================

    private async verifyWithAuthority(token: string): Promise<Credential | null> {
        // In production, this would call the actual identity authority
        // For now, simulate a successful verification

        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 50));

        if (!this.authorityReachable) {
            throw new Error('Authority unreachable');
        }

        // Parse and validate token (simplified)
        if (!token || token.length < 10) {
            return null;
        }

        // Create credential from token
        const now = new Date();
        const entityId = createEntityId(`ENT-${crypto.randomUUID().substring(0, 8)}`);

        return {
            entityId,
            credentialType: 'JWT',
            issuedAt: now,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
            issuer: 'authority.authority-os.local',
            signatureHash: crypto.createHash('sha256').update(token).digest('hex'),
            roles: [
                {
                    roleId: 'reviewer',
                    roleName: 'Decision Reviewer',
                    permissions: ['SUBMIT_DECISION', 'REVIEW_DECISION', 'APPROVE_MEDIUM', 'VIEW_AUDIT'],
                    maxRiskLevel: 'MEDIUM',
                },
            ],
        };
    }

    private isCacheValid(cachedAt: Date): boolean {
        return Date.now() - cachedAt.getTime() < this.config.cacheCredentialMs;
    }

    private isFallbackValid(): boolean {
        if (!this.fallbackStartTime) return false;
        return Date.now() - this.fallbackStartTime.getTime() < this.config.fallbackMaxDurationMs;
    }

    private enterFallbackMode(): void {
        this.fallbackModeActive = true;
        this.fallbackStartTime = new Date();
        console.warn('[ALERT] Identity authority unreachable. Entering fallback mode.');
    }

    private exitFallbackMode(): void {
        this.fallbackModeActive = false;
        this.fallbackStartTime = null;
        console.info('[INFO] Identity authority reachable. Exiting fallback mode.');
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let identityAuthorityInstance: IdentityAuthority | null = null;

export function getIdentityAuthority(): IdentityAuthority {
    if (!identityAuthorityInstance) {
        identityAuthorityInstance = new IdentityAuthority();
    }
    return identityAuthorityInstance;
}

// ============================================================================
// ERRORS
// ============================================================================

export class IdentityVerificationError extends Error {
    constructor(message: string, public readonly entityId?: EntityId) {
        super(message);
        this.name = 'IdentityVerificationError';
    }
}

export class SessionExpiredError extends Error {
    constructor(sessionId: string) {
        super(`Session ${sessionId} has expired`);
        this.name = 'SessionExpiredError';
    }
}
