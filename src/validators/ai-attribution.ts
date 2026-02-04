/**
 * Authority OS — AI Attribution Validator
 * INV-V02: All AI attribution metadata must be complete and verifiable
 * 
 * Validates:
 * - Model ID → required, no anonymous models
 * - Version → required, must be registered
 * - Training category → required
 * - Deployment environment → required
 */

import { ModelId, createModelId } from '../core/types';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface AIAttribution {
    modelId: string;
    version: string;
    trainingCategory: TrainingCategory;
    deploymentEnvironment: DeploymentEnvironment;
    confidenceScore?: number;
    inputHash?: string;
    outputHash?: string;
}

export type TrainingCategory =
    | 'SUPERVISED'
    | 'UNSUPERVISED'
    | 'REINFORCEMENT'
    | 'SEMI_SUPERVISED'
    | 'TRANSFER_LEARNING'
    | 'FINE_TUNED'
    | 'FOUNDATION';

export type DeploymentEnvironment =
    | 'DEVELOPMENT'
    | 'STAGING'
    | 'PRODUCTION'
    | 'CANARY'
    | 'SHADOW';

export interface AttributionValidationResult {
    valid: boolean;
    modelId: ModelId | null;
    errors: AttributionError[];
}

export interface AttributionError {
    field: string;
    code: string;
    message: string;
}

// ============================================================================
// MODEL REGISTRY (would be loaded from config in production)
// ============================================================================

interface RegisteredModel {
    id: string;
    versions: string[];
    allowedEnvironments: DeploymentEnvironment[];
    trainingCategories: TrainingCategory[];
}

const MODEL_REGISTRY = new Map<string, RegisteredModel>([
    ['gpt-4', {
        id: 'gpt-4',
        versions: ['4.0', '4.0-turbo', '4.1'],
        allowedEnvironments: ['PRODUCTION', 'STAGING', 'CANARY'],
        trainingCategories: ['FOUNDATION', 'FINE_TUNED'],
    }],
    ['claude-3', {
        id: 'claude-3',
        versions: ['3.0', '3.5', '3.5-sonnet'],
        allowedEnvironments: ['PRODUCTION', 'STAGING'],
        trainingCategories: ['FOUNDATION'],
    }],
    ['internal-risk-model', {
        id: 'internal-risk-model',
        versions: ['1.0', '1.1', '2.0'],
        allowedEnvironments: ['PRODUCTION', 'STAGING', 'DEVELOPMENT'],
        trainingCategories: ['SUPERVISED', 'FINE_TUNED'],
    }],
]);

// ============================================================================
// VALIDATOR
// ============================================================================

export class AIAttributionValidator {
    /**
     * Validate AI attribution metadata.
     * INV-V02: Main enforcement point.
     */
    validate(attribution: AIAttribution | null | undefined): AttributionValidationResult {
        const errors: AttributionError[] = [];

        // Check for null/undefined
        if (!attribution) {
            errors.push({
                field: 'attribution',
                code: 'ATTRIBUTION_REQUIRED',
                message: 'AI attribution metadata is required when AI is involved',
            });
            this.logRejection('ATTRIBUTION_REQUIRED', null);
            return { valid: false, modelId: null, errors };
        }

        // Validate model ID not anonymous
        if (!this.validateModelId(attribution.modelId)) {
            errors.push({
                field: 'modelId',
                code: 'ANONYMOUS_MODEL',
                message: 'Model ID is required. Anonymous models are not allowed.',
            });
        }

        // Validate version
        const versionValidation = this.validateVersion(attribution.modelId, attribution.version);
        if (!versionValidation.valid) {
            errors.push({
                field: 'version',
                code: 'INVALID_VERSION',
                message: versionValidation.message,
            });
        }

        // Validate training category
        if (!this.validateTrainingCategory(attribution.trainingCategory)) {
            errors.push({
                field: 'trainingCategory',
                code: 'INVALID_TRAINING_CATEGORY',
                message: `Training category '${attribution.trainingCategory}' is not valid`,
            });
        }

        // Validate deployment environment
        const envValidation = this.validateDeploymentEnvironment(
            attribution.modelId,
            attribution.deploymentEnvironment
        );
        if (!envValidation.valid) {
            errors.push({
                field: 'deploymentEnvironment',
                code: 'INVALID_ENVIRONMENT',
                message: envValidation.message,
            });
        }

        if (errors.length > 0) {
            this.logRejection('ATTRIBUTION_INVALID', attribution);
            return { valid: false, modelId: null, errors };
        }

        const modelId = createModelId(attribution.modelId);
        return { valid: true, modelId, errors: [] };
    }

    /**
     * Check if attribution declares AI involvement correctly.
     */
    validatePresenceDeclaration(declared: boolean, attribution: AIAttribution | null): boolean {
        if (declared && !attribution) {
            return false; // Declared AI but no attribution
        }
        if (!declared && attribution) {
            return false; // Attribution provided but declared no AI
        }
        return true;
    }

    // ============================================================================
    // VALIDATION METHODS
    // ============================================================================

    private validateModelId(modelId: string | null | undefined): boolean {
        if (!modelId || modelId.trim() === '') {
            return false;
        }
        if (modelId === 'anonymous' || modelId === 'unknown') {
            return false;
        }
        return true;
    }

    private validateVersion(
        modelId: string,
        version: string
    ): { valid: boolean; message: string } {
        if (!version || version.trim() === '') {
            return { valid: false, message: 'Version is required' };
        }

        const registeredModel = MODEL_REGISTRY.get(modelId);
        if (registeredModel) {
            if (!registeredModel.versions.includes(version)) {
                return {
                    valid: false,
                    message: `Version '${version}' is not registered for model '${modelId}'`,
                };
            }
        }
        // If model not in registry, allow any version (external models)
        return { valid: true, message: '' };
    }

    private validateTrainingCategory(category: TrainingCategory): boolean {
        const validCategories: TrainingCategory[] = [
            'SUPERVISED',
            'UNSUPERVISED',
            'REINFORCEMENT',
            'SEMI_SUPERVISED',
            'TRANSFER_LEARNING',
            'FINE_TUNED',
            'FOUNDATION',
        ];
        return validCategories.includes(category);
    }

    private validateDeploymentEnvironment(
        modelId: string,
        environment: DeploymentEnvironment
    ): { valid: boolean; message: string } {
        const validEnvironments: DeploymentEnvironment[] = [
            'DEVELOPMENT',
            'STAGING',
            'PRODUCTION',
            'CANARY',
            'SHADOW',
        ];

        if (!validEnvironments.includes(environment)) {
            return { valid: false, message: `Invalid deployment environment '${environment}'` };
        }

        const registeredModel = MODEL_REGISTRY.get(modelId);
        if (registeredModel) {
            if (!registeredModel.allowedEnvironments.includes(environment)) {
                return {
                    valid: false,
                    message: `Model '${modelId}' is not approved for '${environment}' environment`,
                };
            }
        }

        return { valid: true, message: '' };
    }

    private logRejection(code: string, attribution: AIAttribution | null): void {
        getAuditLog().append('SYSTEM_EVENT', {
            event: 'AI_ATTRIBUTION_REJECTED',
            code,
            modelId: attribution?.modelId || null,
            timestamp: new Date().toISOString(),
        });
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let validatorInstance: AIAttributionValidator | null = null;

export function getAIAttributionValidator(): AIAttributionValidator {
    if (!validatorInstance) {
        validatorInstance = new AIAttributionValidator();
    }
    return validatorInstance;
}
