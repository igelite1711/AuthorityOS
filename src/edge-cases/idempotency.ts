/**
 * Authority OS — Idempotency Enforcer (E2)
 * INV-V05 / INV-E02: Concurrent identical submissions yield same result
 * 
 * Logic:
 * - Check Cache: Return existing if key matches
 * - Lock Key: Prevent concurrent processing of same key
 * - Atomic Commit: Ensure only one writer succeeds
 */

import { DecisionId, IdempotencyKey } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface IdempotencyResult {
    status: 'NEW' | 'EXISTING' | 'LOCKED';
    decisionId?: DecisionId;
}

// ============================================================================
// ENFORCER
// ============================================================================

export class IdempotencyEnforcer {
    private locks = new Map<string, boolean>();
    private cache = new Map<string, DecisionId>();

    /**
     * Acquire execution right for an idempotency key.
     * INV-E02: Concurrency control.
     */
    async acquire(key: IdempotencyKey): Promise<IdempotencyResult> {
        // 1. Check if already completed
        if (this.cache.has(key)) {
            return { status: 'EXISTING', decisionId: this.cache.get(key) };
        }

        // 2. Check if currently processing
        if (this.locks.get(key)) {
            return { status: 'LOCKED' };
        }

        // 3. Lock
        this.locks.set(key, true);
        return { status: 'NEW' };
    }

    /**
     * Commit result for a key.
     */
    commit(key: IdempotencyKey, decisionId: DecisionId): void {
        this.cache.set(key, decisionId);
        this.locks.delete(key);
    }

    /**
     * Release lock on failure.
     */
    release(key: IdempotencyKey): void {
        this.locks.delete(key);
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: IdempotencyEnforcer | null = null;

export function getIdempotencyEnforcer(): IdempotencyEnforcer {
    if (!instance) {
        instance = new IdempotencyEnforcer();
    }
    return instance;
}
