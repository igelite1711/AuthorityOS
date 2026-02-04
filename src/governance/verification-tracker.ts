/**
 * Authority OS — Verification Window Tracker (O1)
 * INV-O01: All assumptions have explicit validity windows
 * 
 * Logic:
 * - Tracks validity of Regulatory, Identity, Risk, and Mandate assumptions
 * - Calculates remaining validity
 * - Blocks usage if expired
 */

import { getTimeSource } from '../core/time-source';

// ============================================================================
// TYPES
// ============================================================================

export type AssumptionType = 'REGULATORY' | 'IDENTITY' | 'RISK_MODEL' | 'MANDATE';

export interface Assumption {
    id: string;
    type: AssumptionType;
    verifiedAt: Date;
    validityMonths: number;
}

export interface VerificationStatus {
    active: boolean;
    expired: boolean;
    remainingDays: number;
    expiryDate: Date;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DEFAULT_VALIDITY_MONTHS: Record<AssumptionType, number> = {
    'REGULATORY': 12, // 12-36 months default
    'IDENTITY': 24,   // 24-60 months default
    'RISK_MODEL': 6,  // 6-12 months default
    'MANDATE': 12,    // 12-24 months default
};

// ============================================================================
// TRACKER
// ============================================================================

export class VerificationTracker {
    /**
     * Check status of a specific assumption.
     * INV-O01: Window enforcement.
     */
    checkStatus(assumption: Assumption): VerificationStatus {
        const timeSource = getTimeSource();
        const now = timeSource.now();

        // Calculate expiry
        const expiryDate = new Date(assumption.verifiedAt);
        expiryDate.setMonth(expiryDate.getMonth() + assumption.validityMonths);

        // Diff
        const msDiff = expiryDate.getTime() - now.getTime();
        const resultDetails = this.calculateResult(msDiff);

        return {
            active: msDiff > 0,
            expired: msDiff <= 0,
            remainingDays: resultDetails.days,
            expiryDate,
        };
    }

    /**
     * Create a new assumption record with default validities.
     */
    createAssumption(id: string, type: AssumptionType, verifiedAt: Date = new Date()): Assumption {
        return {
            id,
            type,
            verifiedAt,
            validityMonths: DEFAULT_VALIDITY_MONTHS[type],
        };
    }

    private calculateResult(msDiff: number): { days: number } {
        const ONE_DAY = 24 * 60 * 60 * 1000;
        return {
            days: Math.floor(msDiff / ONE_DAY),
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: VerificationTracker | null = null;

export function getVerificationTracker(): VerificationTracker {
    if (!instance) {
        instance = new VerificationTracker();
    }
    return instance;
}
