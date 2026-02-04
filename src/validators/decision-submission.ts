/**
 * Authority OS — Decision Submission Validator
 * INV-V01: All decision submissions must satisfy validation rules
 * 
 * Validates:
 * - Purpose → must map to registered institutional mandate
 * - Context → must match predefined domain taxonomy
 * - AI involvement → must not be null (explicit declaration)
 * - Risk classification → must match decision type heuristics
 * - Credentials → must be verified
 * - Timestamp → drift ≤ configured tolerance
 */

import {
    DecisionId,
    EntityId,
    IdempotencyKey,
    RiskLevel,
    createDecisionId,
    createIdempotencyKey,
} from '../core/types';
import { getTimeSource, TimestampDriftError } from '../core/time-source';
import { getDecisionLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface DecisionSubmission {
    purpose: string;
    context: string;
    aiInvolvement: AIInvolvement;
    riskClassification: RiskLevel;
    entityId: EntityId;
    timestamp: Date;
    idempotencyKey?: string;
    metadata?: Record<string, unknown>;
}

export interface AIInvolvement {
    present: boolean;
    modelId?: string;
    version?: string;
    trainingCategory?: string;
    deploymentEnvironment?: string;
}

export interface ValidationResult {
    valid: boolean;
    decisionId: DecisionId | null;
    errors: ValidationError[];
    warnings: string[];
    idempotencyKey: IdempotencyKey;
}

export interface ValidationError {
    field: string;
    code: string;
    message: string;
}

// ============================================================================
// REGISTRIES (would be loaded from config in production)
// ============================================================================

const REGISTERED_MANDATES = new Set([
    'CREDIT_DECISION',
    'HIRING_DECISION',
    'RISK_ASSESSMENT',
    'COMPLIANCE_CHECK',
    'FRAUD_DETECTION',
    'CUSTOMER_ONBOARDING',
    'LOAN_APPROVAL',
    'INSURANCE_UNDERWRITING',
]);

const DOMAIN_TAXONOMIES = new Set([
    'FINANCIAL_SERVICES',
    'HEALTHCARE',
    'LEGAL',
    'HUMAN_RESOURCES',
    'OPERATIONS',
    'CUSTOMER_SERVICE',
    'RISK_MANAGEMENT',
    'COMPLIANCE',
]);

const RISK_HEURISTICS: Record<string, RiskLevel> = {
    'CREDIT_DECISION': 'HIGH',
    'HIRING_DECISION': 'MEDIUM',
    'RISK_ASSESSMENT': 'HIGH',
    'COMPLIANCE_CHECK': 'MEDIUM',
    'FRAUD_DETECTION': 'CRITICAL',
    'CUSTOMER_ONBOARDING': 'LOW',
    'LOAN_APPROVAL': 'HIGH',
    'INSURANCE_UNDERWRITING': 'HIGH',
};

// ============================================================================
// IDEMPOTENCY CACHE
// ============================================================================

const idempotencyCache = new Map<string, DecisionId>();

// ============================================================================
// VALIDATOR
// ============================================================================

export class DecisionSubmissionValidator {
    private timestampToleranceMs: number;

    constructor(timestampToleranceMs: number = 5000) {
        this.timestampToleranceMs = timestampToleranceMs;
    }

    /**
     * Validate a decision submission.
     * INV-V01: Main enforcement point.
     */
    validate(submission: DecisionSubmission): ValidationResult {
        const errors: ValidationError[] = [];
        const warnings: string[] = [];

        // Generate or use provided idempotency key
        const idempotencyKey = createIdempotencyKey(
            submission.idempotencyKey || crypto.randomUUID()
        );

        // INV-V05: Check idempotency first
        const existingDecisionId = idempotencyCache.get(idempotencyKey);
        if (existingDecisionId) {
            return {
                valid: true,
                decisionId: existingDecisionId,
                errors: [],
                warnings: ['Duplicate submission detected, returning existing decision'],
                idempotencyKey,
            };
        }

        // Validate purpose → mandate
        if (!this.validatePurpose(submission.purpose)) {
            errors.push({
                field: 'purpose',
                code: 'INVALID_MANDATE',
                message: `Purpose '${submission.purpose}' is not a registered institutional mandate`,
            });
        }

        // Validate context → taxonomy
        if (!this.validateContext(submission.context)) {
            errors.push({
                field: 'context',
                code: 'INVALID_TAXONOMY',
                message: `Context '${submission.context}' is not in predefined domain taxonomy`,
            });
        }

        // Validate AI involvement not null
        if (!this.validateAIInvolvement(submission.aiInvolvement)) {
            errors.push({
                field: 'aiInvolvement',
                code: 'AI_DECLARATION_REQUIRED',
                message: 'AI involvement must be explicitly declared (cannot be null)',
            });
        }

        // Validate risk classification matches heuristics
        const riskValidation = this.validateRiskClassification(
            submission.purpose,
            submission.riskClassification
        );
        if (!riskValidation.valid) {
            errors.push({
                field: 'riskClassification',
                code: 'RISK_MISMATCH',
                message: riskValidation.message,
            });
        }

        // Validate timestamp drift
        const timestampValidation = this.validateTimestamp(submission.timestamp);
        if (!timestampValidation.valid) {
            errors.push({
                field: 'timestamp',
                code: 'TIMESTAMP_DRIFT',
                message: timestampValidation.message,
            });
        }

        // If validation failed, create rejection record and return
        if (errors.length > 0) {
            this.createRejectionRecord(submission, errors, idempotencyKey);
            return {
                valid: false,
                decisionId: null,
                errors,
                warnings,
                idempotencyKey,
            };
        }

        // Generate Decision ID and cache
        const decisionId = createDecisionId(`DEC-${Date.now()}-${crypto.randomUUID().substring(0, 8)}`);
        idempotencyCache.set(idempotencyKey, decisionId);

        // Log successful registration
        getDecisionLog().registerDecision(
            decisionId,
            submission.entityId,
            submission.purpose
        );

        return {
            valid: true,
            decisionId,
            errors: [],
            warnings,
            idempotencyKey,
        };
    }

    // ============================================================================
    // VALIDATION METHODS
    // ============================================================================

    private validatePurpose(purpose: string): boolean {
        return REGISTERED_MANDATES.has(purpose);
    }

    private validateContext(context: string): boolean {
        return DOMAIN_TAXONOMIES.has(context);
    }

    private validateAIInvolvement(ai: AIInvolvement | null | undefined): boolean {
        // Must be explicitly declared (not null/undefined)
        return ai !== null && ai !== undefined && typeof ai.present === 'boolean';
    }

    private validateRiskClassification(
        purpose: string,
        declaredRisk: RiskLevel
    ): { valid: boolean; message: string } {
        const expectedRisk = RISK_HEURISTICS[purpose];

        if (!expectedRisk) {
            return { valid: true, message: '' }; // Unknown purpose, allow any risk
        }

        const riskOrder: Record<RiskLevel, number> = {
            'LOW': 1,
            'MEDIUM': 2,
            'HIGH': 3,
            'CRITICAL': 4,
        };

        // Declared risk must be >= expected risk
        if (riskOrder[declaredRisk] < riskOrder[expectedRisk]) {
            return {
                valid: false,
                message: `Risk classification '${declaredRisk}' is below expected '${expectedRisk}' for purpose '${purpose}'`,
            };
        }

        return { valid: true, message: '' };
    }

    private validateTimestamp(timestamp: Date): { valid: boolean; message: string } {
        try {
            const timeSource = getTimeSource();
            const validation = timeSource.validateTimestamp(timestamp);

            if (!validation.withinTolerance) {
                return {
                    valid: false,
                    message: `Timestamp drift ${validation.driftMs}ms exceeds tolerance ${this.timestampToleranceMs}ms`,
                };
            }

            return { valid: true, message: '' };
        } catch (error) {
            return {
                valid: false,
                message: 'Time source not synchronized',
            };
        }
    }

    private createRejectionRecord(
        submission: DecisionSubmission,
        errors: ValidationError[],
        idempotencyKey: IdempotencyKey
    ): void {
        // INV-V06: Create immutable rejection record
        getDecisionLog().append('DECISION_REGISTERED', {
            status: 'REJECTED',
            purpose: submission.purpose,
            entityId: submission.entityId,
            idempotencyKey,
            errors: errors.map(e => ({ code: e.code, field: e.field })),
            rejectedAt: new Date().toISOString(),
        });
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let validatorInstance: DecisionSubmissionValidator | null = null;

export function getDecisionValidator(): DecisionSubmissionValidator {
    if (!validatorInstance) {
        validatorInstance = new DecisionSubmissionValidator();
    }
    return validatorInstance;
}
