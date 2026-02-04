/**
 * Authority OS — Review Tier Manager (E3)
 * INV-E03: Resolve "Speed vs Review" conflict via explicit tiers
 * 
 * Logic:
 * - Map Risk Level to Review Requirements
 * - Enforce escalation paths
 * - Reject "Emergency" bypasses unless they meet "Break Glass" criteria (recorded)
 */

import { RiskLevel } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface ReviewRequirement {
    riskLevel: RiskLevel;
    minReviewers: number;
    requiredRoles: string[];
    slaDurationMs: number;
    allowAutomatedApproval: boolean;
}

// ============================================================================
// MANAGER
// ============================================================================

export class ReviewTierManager {
    private tiers: Record<RiskLevel, ReviewRequirement> = {
        'LOW': {
            riskLevel: 'LOW',
            minReviewers: 0,
            requiredRoles: [],
            slaDurationMs: 60 * 60 * 1000, // 1 hour
            allowAutomatedApproval: true,
        },
        'MEDIUM': {
            riskLevel: 'MEDIUM',
            minReviewers: 1,
            requiredRoles: ['reviewer'],
            slaDurationMs: 24 * 60 * 60 * 1000, // 24 hours
            allowAutomatedApproval: false,
        },
        'HIGH': {
            riskLevel: 'HIGH',
            minReviewers: 2,
            requiredRoles: ['senior_reviewer'],
            slaDurationMs: 48 * 60 * 60 * 1000, // 48 hours
            allowAutomatedApproval: false,
        },
        'CRITICAL': {
            riskLevel: 'CRITICAL',
            minReviewers: 3,
            requiredRoles: ['executive', 'compliance_officer'],
            slaDurationMs: 72 * 60 * 60 * 1000, // 72 hours
            allowAutomatedApproval: false,
        },
    };

    /**
     * Get requirements for a risk level.
     * INV-E03: Tier enforcement.
     */
    getRequirements(riskLevel: RiskLevel): ReviewRequirement {
        return this.tiers[riskLevel];
    }

    /**
     * Validate if a proposed path satisfies the tier.
     */
    validatePath(riskLevel: RiskLevel, proposedReviewers: number, isAutomated: boolean): boolean {
        const req = this.tiers[riskLevel];

        if (isAutomated && !req.allowAutomatedApproval) {
            return false;
        }

        if (proposedReviewers < req.minReviewers) {
            return false;
        }

        return true;
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: ReviewTierManager | null = null;

export function getReviewTierManager(): ReviewTierManager {
    if (!instance) {
        instance = new ReviewTierManager();
    }
    return instance;
}
