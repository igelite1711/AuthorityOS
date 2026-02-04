/**
 * Authority OS — Decision Traceability (G1)
 * INV-G01: Complete decision lifecycle is traceable via unique ID
 * 
 * Guarantees:
 * - ID Resolution: Every valid ID resolves to a decision record
 * - State Construction: Current state derives deterministically from logs
 * - Orphan Detection: No decision exists without a genesis record
 */

import { DecisionId, EntityId, RiskLevel } from '../core/types';
import { getDecisionLog, LogEntry } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface DecisionState {
    decisionId: DecisionId;
    status: DecisionStatus;
    purpose: string;
    initiator: EntityId;
    createdAt: Date;
    lastUpdatedAt: Date;
    reviews: ReviewRecord[];
    history: LogEntry[];
}

export type DecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'QUARANTINED';

export interface ReviewRecord {
    reviewerId: EntityId;
    action: string;
    rationale: string;
    timestamp: Date;
}

export interface TraceabilityResult {
    found: boolean;
    state: DecisionState | null;
    orphan: boolean;
    integrityValid: boolean;
}

// ============================================================================
// TRACEABILITY ENGINE
// ============================================================================

export class DecisionTraceability {
    /**
     * Resolve a Decision ID to its comprehensive state.
     * INV-G01: ID Resolution & State Reconstruction.
     */
    resolveDecision(decisionId: DecisionId): TraceabilityResult {
        const log = getDecisionLog();

        // 1. Fetch all events for this decision
        // In a real DB, this would be an indexed query. 
        // Here we scan the log (acceptable for immutable log pattern in memory).
        const events = log.query().filter(e => {
            const payload = e.payload as any;
            return payload.decisionId === decisionId;
        });

        if (events.length === 0) {
            return {
                found: false,
                state: null,
                orphan: false, // Not an orphan if it doesn't exist at all
                integrityValid: true,
            };
        }

        // 2. Check for Genesis (Registration)
        const genesis = events.find(e => e.entryType === 'DECISION_REGISTERED');

        if (!genesis) {
            return {
                found: true,
                state: null,
                orphan: true, // Events exist but no registration = Orphan
                integrityValid: false,
            };
        }

        // 3. Reconstruct State
        const state = this.reconstructState(decisionId, genesis, events);

        return {
            found: true,
            state,
            orphan: false,
            integrityValid: true,
        };
    }

    /**
     * Reconstruct state by replaying events.
     */
    private reconstructState(
        decisionId: DecisionId,
        genesis: LogEntry,
        events: LogEntry[]
    ): DecisionState {
        const genesisPayload = genesis.payload as any;

        const state: DecisionState = {
            decisionId,
            status: 'PENDING',
            purpose: genesisPayload.purpose,
            initiator: genesisPayload.entityId,
            createdAt: new Date(genesisPayload.registeredAt),
            lastUpdatedAt: new Date(genesisPayload.registeredAt),
            reviews: [],
            history: events,
        };

        // Sort events by ID to ensure total ordering
        const sortedEvents = [...events].sort((a, b) => a.entryId - b.entryId);

        for (const event of sortedEvents) {
            const payload = event.payload as any;

            // Update timestamp
            if (new Date(event.timestamp) > state.lastUpdatedAt) {
                state.lastUpdatedAt = new Date(event.timestamp);
            }

            // Apply state transitions
            switch (event.entryType) {
                case 'REVIEW_SUBMITTED':
                    state.reviews.push({
                        reviewerId: payload.reviewerId,
                        action: payload.action,
                        rationale: payload.rationale,
                        timestamp: new Date(payload.reviewedAt),
                    });

                    if (payload.action === 'REJECT') {
                        state.status = 'REJECTED';
                    }
                    break;

                case 'LEGITIMACY_GRANTED':
                    if (state.status !== 'REJECTED') {
                        state.status = 'APPROVED';
                    }
                    break;

                case 'DECISION_REGISTERED':
                    // Already handled in init
                    if (payload.status === 'REJECTED') {
                        state.status = 'REJECTED'; // Immediate rejection (e.g. validation failure)
                    }
                    break;
            }
        }

        return state;
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let traceabilityInstance: DecisionTraceability | null = null;

export function getDecisionTraceability(): DecisionTraceability {
    if (!traceabilityInstance) {
        traceabilityInstance = new DecisionTraceability();
    }
    return traceabilityInstance;
}
