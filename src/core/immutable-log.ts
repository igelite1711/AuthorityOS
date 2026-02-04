/**
 * Authority OS — Immutable Log
 * INV-F02: All log entries are append-only with SHA-256 hash chain
 * 
 * Guarantees:
 * - Entries can only be appended, never modified or deleted
 * - Each entry contains hash of previous entry
 * - Chain integrity is verifiable at any time
 * - Corruption is detectable immediately
 */

import * as crypto from 'crypto';
import { DecisionId, EntityId, createDecisionId } from './types';

// ============================================================================
// TYPES
// ============================================================================

export interface LogEntry<T = unknown> {
    readonly entryId: number;
    readonly entryHash: string;
    readonly previousHash: string;
    readonly timestamp: Date;
    readonly entryType: LogEntryType;
    readonly payload: T;
}

export type LogEntryType =
    | 'DECISION_REGISTERED'
    | 'DECISION_UPDATED'
    | 'REVIEW_SUBMITTED'
    | 'LEGITIMACY_GRANTED'
    | 'LEGITIMACY_REVOKED'
    | 'ROLLBACK_EXECUTED'
    | 'INVARIANT_VIOLATION'
    | 'GATE_TRANSITION'
    | 'SYSTEM_EVENT';

export interface LogVerificationResult {
    valid: boolean;
    entriesVerified: number;
    corruptedAt?: number;
    message: string;
}

export interface LogQueryOptions {
    fromEntry?: number;
    toEntry?: number;
    entryType?: LogEntryType;
    limit?: number;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const GENESIS_HASH = 'GENESIS_0000000000000000000000000000000000000000000000000000000000000000';

// ============================================================================
// IMMUTABLE LOG CLASS
// ============================================================================

export class ImmutableLog {
    private entries: LogEntry[] = [];
    private currentHash: string = GENESIS_HASH;
    private locked: boolean = false;

    constructor() {
        // Log starts empty with genesis hash
    }

    /**
     * Append a new entry to the log.
     * INV-F02: This is the ONLY way to add data.
     */
    append<T>(entryType: LogEntryType, payload: T): LogEntry<T> {
        if (this.locked) {
            throw new LogCorruptionError('Log is locked due to corruption detection');
        }

        const entry: LogEntry<T> = {
            entryId: this.entries.length,
            previousHash: this.currentHash,
            timestamp: new Date(),
            entryType,
            payload,
            entryHash: '', // Will be computed
        };

        // Compute hash including all fields except entryHash itself
        const hashInput = JSON.stringify({
            entryId: entry.entryId,
            previousHash: entry.previousHash,
            timestamp: entry.timestamp.toISOString(),
            entryType: entry.entryType,
            payload: entry.payload,
        });

        const entryHash = crypto
            .createHash('sha256')
            .update(hashInput)
            .digest('hex');

        // Create immutable entry with hash
        const finalEntry: LogEntry<T> = Object.freeze({
            ...entry,
            entryHash,
        });

        this.entries.push(finalEntry as LogEntry);
        this.currentHash = entryHash;

        return finalEntry;
    }

    /**
     * Get entry by ID.
     * Returns undefined if not found.
     */
    get(entryId: number): LogEntry | undefined {
        return this.entries[entryId];
    }

    /**
     * Query entries with filtering.
     */
    query(options: LogQueryOptions = {}): LogEntry[] {
        let result = this.entries;

        if (options.fromEntry !== undefined) {
            result = result.filter(e => e.entryId >= options.fromEntry!);
        }

        if (options.toEntry !== undefined) {
            result = result.filter(e => e.entryId <= options.toEntry!);
        }

        if (options.entryType !== undefined) {
            result = result.filter(e => e.entryType === options.entryType);
        }

        if (options.limit !== undefined) {
            result = result.slice(0, options.limit);
        }

        return result;
    }

    /**
     * Verify the entire hash chain.
     * INV-D04: Detect retroactive modification.
     */
    verifyChain(): LogVerificationResult {
        if (this.entries.length === 0) {
            return {
                valid: true,
                entriesVerified: 0,
                message: 'Empty log, chain valid',
            };
        }

        let expectedPreviousHash = GENESIS_HASH;

        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];

            // Verify previous hash chain
            if (entry.previousHash !== expectedPreviousHash) {
                this.locked = true;
                return {
                    valid: false,
                    entriesVerified: i,
                    corruptedAt: i,
                    message: `Chain broken at entry ${i}: expected previous hash ${expectedPreviousHash}, got ${entry.previousHash}`,
                };
            }

            // Recompute hash and verify
            const hashInput = JSON.stringify({
                entryId: entry.entryId,
                previousHash: entry.previousHash,
                timestamp: entry.timestamp.toISOString(),
                entryType: entry.entryType,
                payload: entry.payload,
            });

            const computedHash = crypto
                .createHash('sha256')
                .update(hashInput)
                .digest('hex');

            if (computedHash !== entry.entryHash) {
                this.locked = true;
                return {
                    valid: false,
                    entriesVerified: i,
                    corruptedAt: i,
                    message: `Hash mismatch at entry ${i}: computed ${computedHash}, stored ${entry.entryHash}`,
                };
            }

            expectedPreviousHash = entry.entryHash;
        }

        return {
            valid: true,
            entriesVerified: this.entries.length,
            message: `All ${this.entries.length} entries verified`,
        };
    }

    /**
     * Get current log state.
     */
    getState(): { entryCount: number; currentHash: string; locked: boolean } {
        return {
            entryCount: this.entries.length,
            currentHash: this.currentHash,
            locked: this.locked,
        };
    }

    /**
     * Get latest entry hash (for external verification).
     */
    getLatestHash(): string {
        return this.currentHash;
    }

    /**
     * Export log for backup (read-only copy).
     */
    export(): readonly LogEntry[] {
        return Object.freeze([...this.entries]);
    }
}

// ============================================================================
// SPECIALIZED LOG TYPES
// ============================================================================

/**
 * Decision Log — tracks all decision lifecycle events.
 */
export class DecisionLog extends ImmutableLog {
    registerDecision(decisionId: DecisionId, entityId: EntityId, purpose: string): LogEntry {
        return this.append('DECISION_REGISTERED', {
            decisionId,
            entityId,
            purpose,
            registeredAt: new Date().toISOString(),
        });
    }

    recordReview(decisionId: DecisionId, reviewerId: EntityId, action: 'APPROVE' | 'REJECT' | 'MODIFY', rationale: string): LogEntry {
        return this.append('REVIEW_SUBMITTED', {
            decisionId,
            reviewerId,
            action,
            rationale,
            reviewedAt: new Date().toISOString(),
        });
    }

    grantLegitimacy(decisionId: DecisionId, grantedBy: EntityId, signatureHash: string): LogEntry {
        return this.append('LEGITIMACY_GRANTED', {
            decisionId,
            grantedBy,
            signatureHash,
            grantedAt: new Date().toISOString(),
        });
    }

    recordRollback(invariantId: string, action: string, context: Record<string, unknown>): LogEntry {
        return this.append('ROLLBACK_EXECUTED', {
            invariantId,
            action,
            context,
            rolledBackAt: new Date().toISOString(),
        });
    }
}

/**
 * Audit Log — tracks all system and enforcement events.
 */
export class AuditLog extends ImmutableLog {
    recordInvariantCheck(invariantId: string, passed: boolean, message: string): LogEntry {
        return this.append(passed ? 'SYSTEM_EVENT' : 'INVARIANT_VIOLATION', {
            invariantId,
            passed,
            message,
            checkedAt: new Date().toISOString(),
        });
    }

    recordGateTransition(gateName: string, result: 'ALLOWED' | 'BLOCKED', healthScore: number, reasons: string[]): LogEntry {
        return this.append('GATE_TRANSITION', {
            gateName,
            result,
            healthScore,
            reasons,
            transitionAt: new Date().toISOString(),
        });
    }
}

// ============================================================================
// ERRORS
// ============================================================================

export class LogCorruptionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LogCorruptionError';
    }
}

// ============================================================================
// SINGLETON INSTANCES
// ============================================================================

let decisionLogInstance: DecisionLog | null = null;
let auditLogInstance: AuditLog | null = null;

export function getDecisionLog(): DecisionLog {
    if (!decisionLogInstance) {
        decisionLogInstance = new DecisionLog();
    }
    return decisionLogInstance;
}

export function getAuditLog(): AuditLog {
    if (!auditLogInstance) {
        auditLogInstance = new AuditLog();
    }
    return auditLogInstance;
}

// ============================================================================
// VERIFICATION EXPORTS
// ============================================================================

export function verifyAllLogs(): { decision: LogVerificationResult; audit: LogVerificationResult } {
    return {
        decision: getDecisionLog().verifyChain(),
        audit: getAuditLog().verifyChain(),
    };
}
