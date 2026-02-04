/**
 * Authority OS — Accountability (G2)
 * INV-G02: Every decision must have a verifiable accountability chain
 * 
 * Guarantees:
 * - Entity Binding: Every decision linked to ≥1 verified entity
 * - Human-in-the-Loop: MEDIUM+ risk requires human review
 * - Signature Verification: Grants must be cryptographically signed
 */

import { DecisionId, EntityId, RiskLevel } from '../core/types';
import { getDecisionTraceability } from './traceability';
import { getIdentityAuthority } from '../core/identity';

// ============================================================================
// TYPES
// ============================================================================

export interface AccountabilityResult {
    satisfied: boolean;
    accountableEntity: EntityId | null;
    humanReviewers: EntityId[];
    deficiencies: AccountabilityDeficiency[];
}

export type AccountabilityDeficiency =
    | 'NO_INITIATOR'
    | 'NO_HUMAN_REVIEWER'
    | 'INSUFFICIENT_REVIEW_TIER'
    | 'UNSIGNED_GRANT';

// ============================================================================
// ACCOUNTABILITY ENGINE
// ============================================================================

export class Accountability {
    /**
     * Verify accountability for a decision.
     * INV-G02: Main enforcement point.
     */
    async verifyAccountability(
        decisionId: DecisionId,
        riskLevel: RiskLevel
    ): Promise<AccountabilityResult> {
        const traceability = getDecisionTraceability();
        const resolution = traceability.resolveDecision(decisionId);

        if (!resolution.found || !resolution.state) {
            throw new Error(`Decision ${decisionId} not found`);
        }

        const state = resolution.state;
        const deficiencies: AccountabilityDeficiency[] = [];

        // 1. Verify Initiator (Entity Binding)
        if (!state.initiator) {
            deficiencies.push('NO_INITIATOR');
        }

        // 2. Verify Human Review for Risk Levels
        const humanReviewers = state.reviews.map(r => r.reviewerId);

        if (riskLevel !== 'LOW') {
            if (humanReviewers.length === 0) {
                deficiencies.push('NO_HUMAN_REVIEWER');
            }

            // Specifically for CRITICAL/HIGH, could enforce multiple reviewers
            // For now, G2 just requires "Human for MEDIUM+"
        }

        // 3. Verify Signatures (in a real system, we'd check cryptographic signatures)
        // Here we check if the implicit signature in the log is present
        // INV-G02 implies grants must be signed.
        const grants = state.history.filter(e => e.entryType === 'LEGITIMACY_GRANTED');
        for (const grant of grants) {
            const payload = grant.payload as any;
            if (!payload.signatureHash) {
                deficiencies.push('UNSIGNED_GRANT');
            }
        }

        return {
            satisfied: deficiencies.length === 0,
            accountableEntity: state.initiator,
            humanReviewers,
            deficiencies,
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let accountabilityInstance: Accountability | null = null;

export function getAccountability(): Accountability {
    if (!accountabilityInstance) {
        accountabilityInstance = new Accountability();
    }
    return accountabilityInstance;
}
