/**
 * Authority OS — Model Agnosticism (G4)
 * INV-G04: System must never execute inference code
 * 
 * Guarantees:
 * - Metadata Only: AI is treated as external actor, only metadata flows through
 * - No Inference: Runtime strictly forbids model execution logic
 * - Reference Architecture: Models are referenced by ID, never embedded
 */

import { ModelId } from '../core/types';

// ============================================================================
// TYPES
// ============================================================================

export interface ModelMetadata {
    modelId: ModelId;
    version: string;
    // Note: No 'weights', 'parameters', or 'predict' methods here.
    // The type definition itself restricts the data shape.
}

export interface AgnosticismCheckResult {
    passed: boolean;
    violations: string[];
}

// ============================================================================
// ENGINE
// ============================================================================

export class ModelAgnosticism {
    /**
     * Validate that data structure contains no inference logic or heavy artifacts.
     * INV-G04: Main enforcement point.
     */
    validateMetadataOnly(data: any): AgnosticismCheckResult {
        const violations: string[] = [];

        if (this.hasExecutableCode(data)) {
            violations.push('EXECUTABLE_CODE_DETECTED');
        }

        if (this.hasHeavyArtifacts(data)) {
            violations.push('HEAVY_ARTIFACTS_DETECTED');
        }

        if (this.hasInferenceMethods(data)) {
            violations.push('INFERENCE_METHOD_DETECTED');
        }

        return {
            passed: violations.length === 0,
            violations,
        };
    }

    // ============================================================================
    // PRIVATE CHECKS
    // ============================================================================

    private hasExecutableCode(data: any): boolean {
        // Heuristic: check for serialized functions or suspicious keys
        const json = JSON.stringify(data);
        return json.includes('function(') || json.includes('=>') || json.includes('eval(');
    }

    private hasHeavyArtifacts(data: any): boolean {
        // Heuristic: Check for large binary strings like base64 encoded weights
        // Simplified check: value length > 10KB
        const json = JSON.stringify(data);
        return json.length > 10 * 1024; // 10KB limit for metadata
    }

    private hasInferenceMethods(data: any): boolean {
        // Runtime check if object has methods like 'predict', 'infer', 'forward'
        if (typeof data !== 'object' || data === null) return false;

        const forbiddenMethods = ['predict', 'infer', 'forward', 'classify', 'generate'];

        // Check keys if it's a plain object
        for (const key of Object.keys(data)) {
            if (forbiddenMethods.includes(key)) return true;
            if (typeof data[key] === 'function') return true; // No functions allowed in metadata
        }

        return false;
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let agnosticismInstance: ModelAgnosticism | null = null;

export function getModelAgnosticism(): ModelAgnosticism {
    if (!agnosticismInstance) {
        agnosticismInstance = new ModelAgnosticism();
    }
    return agnosticismInstance;
}
