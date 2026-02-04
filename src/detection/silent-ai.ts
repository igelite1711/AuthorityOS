/**
 * Authority OS — Silent AI Influence Detector (D2)
 * INV-D02: No AI involvement without explicit attribution
 * 
 * Detection Logic:
 * - Heuristics: Check for superhuman submission speed
 * - Pattern Matching: Detect typical LLM phrasing (simplified regex)
 * - Consistency: Compare declared AI status vs heuristics
 */

import { getDecisionLog, LogEntry } from '../core/immutable-log';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface SilentAIScanResult {
    scannedCount: number;
    suspiciousCount: number;
    suspiciousIds: string[];
}

// ============================================================================
// DETECTOR
// ============================================================================

export class SilentAiDetector {
    // Simplified regex for "AI-ese"
    private readonly AI_PATTERNS = [
        /additionally, it is important to note/i,
        /in summary, the/i,
        /as an ai language model/i,
        /regenerate response/i,
    ];

    /**
     * Run detection scan for silent AI usage.
     * INV-D02: Random cross-checks / heuristics.
     */
    async runScan(options: { sampleSize: number } = { sampleSize: 50 }): Promise<SilentAIScanResult> {
        const log = getDecisionLog();

        // Get registered decisions
        const decisions = log.query({ entryType: 'DECISION_REGISTERED', limit: options.sampleSize });
        const suspiciousIds: string[] = [];

        for (const entry of decisions) {
            if (this.isSuspicious(entry)) {
                const payload = entry.payload as any;
                suspiciousIds.push(payload.decisionId);

                getAuditLog().append('SYSTEM_EVENT', {
                    event: 'FORBIDDEN_STATE_DETECTED',
                    type: 'SILENT_AI_INFLUENCE',
                    decisionId: payload.decisionId,
                    reason: 'Heuristic match',
                    timestamp: new Date().toISOString(),
                });
            }
        }

        return {
            scannedCount: decisions.length,
            suspiciousCount: suspiciousIds.length,
            suspiciousIds,
        };
    }

    private isSuspicious(entry: LogEntry): boolean {
        const payload = entry.payload as any;

        // 1. If AI is declared, it's not "Silent" -> Not suspicious for this detector
        if (payload.aiInvolvement && payload.aiInvolvement.present) {
            return false;
        }

        // 2. Check Submission Speed (if multiple events exist)
        // (Omitted for this single-entry check, would require correlating previous events)

        // 3. Text Heuristics on Purpose/Rationale
        const textToCheck = (payload.purpose || '') + ' ' + (payload.rationale || '');

        for (const pattern of this.AI_PATTERNS) {
            if (pattern.test(textToCheck)) {
                return true;
            }
        }

        return false;
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: SilentAiDetector | null = null;

export function getSilentAiDetector(): SilentAiDetector {
    if (!instance) {
        instance = new SilentAiDetector();
    }
    return instance;
}
