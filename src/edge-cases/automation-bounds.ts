/**
 * Authority OS — Automation Bounds Manager (E4)
 * INV-E04: Resolve "Automation vs Responsibility" via declared bounds
 * 
 * Logic:
 * - Define allowable ranges for automated decisions
 * - Reject automation outside these bounds (require human fallback)
 * - Monitor volume of automated decisions
 */

import { RiskLevel } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface AutomationBounds {
    maxRiskLevel: RiskLevel;
    maxValue?: number; // e.g. transaction amount
    allowedCategories: string[];
    maxDailyVolume: number;
}

// ============================================================================
// MANAGER
// ============================================================================

export class AutomationBoundsManager {
    private bounds: AutomationBounds = {
        maxRiskLevel: 'LOW', // Only LOW risk can be fully automated
        maxValue: 10000,
        allowedCategories: ['CUSTOMER_ONBOARDING', 'ROUTINE_CHECK'],
        maxDailyVolume: 5000,
    };

    private dailyVolume: number = 0;
    private lastReset: Date = new Date();

    /**
     * Check if a decision is within automation bounds.
     * INV-E04: Bounds enforcement.
     */
    checkBounds(
        riskLevel: RiskLevel,
        category: string,
        value: number = 0
    ): { allowed: boolean; reason?: string } {
        // 1. Check Risk Level
        // Simple hierarchy check: LOW <= LOW
        if (riskLevel !== 'LOW' && this.bounds.maxRiskLevel === 'LOW') {
            return { allowed: false, reason: `Risk level ${riskLevel} exceeds max automated level ${this.bounds.maxRiskLevel}` };
        }

        // 2. Check Category
        if (!this.bounds.allowedCategories.includes(category)) {
            return { allowed: false, reason: `Category '${category}' not allowed for automation` };
        }

        // 3. Check Value
        if (this.bounds.maxValue && value > this.bounds.maxValue) {
            return { allowed: false, reason: `Value ${value} exceeds automated limit ${this.bounds.maxValue}` };
        }

        // 4. Check Volume
        this.resetVolumeIfNeeded();
        if (this.dailyVolume >= this.bounds.maxDailyVolume) {
            return { allowed: false, reason: 'Daily automation volume limit reached' };
        }

        return { allowed: true };
    }

    incrementVolume(): void {
        this.resetVolumeIfNeeded();
        this.dailyVolume++;
    }

    private resetVolumeIfNeeded(): void {
        const now = new Date();
        if (now.getDate() !== this.lastReset.getDate()) {
            this.dailyVolume = 0;
            this.lastReset = now;
        }
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: AutomationBoundsManager | null = null;

export function getAutomationBoundsManager(): AutomationBoundsManager {
    if (!instance) {
        instance = new AutomationBoundsManager();
    }
    return instance;
}
