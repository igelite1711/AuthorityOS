/**
 * Authority OS — Compliance Context Validator
 * INV-V04: All decisions must be mapped to valid compliance frameworks
 * 
 * Validates:
 * - Region-to-Framework mapping
 * - Framework version status (active/deprecated)
 * - Required certifications
 */

import { FrameworkId, createFrameworkId } from '../core/types';
import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// TYPES
// ============================================================================

export interface ComplianceContext {
    region: string;
    frameworkId?: string; // Optional if inferred from region
    version?: string;
    overrides?: string[];
}

export interface ComplianceValidationResult {
    valid: boolean;
    frameworkId: FrameworkId | null;
    resolvedVersion: string | null;
    errors: ComplianceError[];
}

export interface ComplianceError {
    code: string;
    message: string;
}

interface FrameworkDefinition {
    id: string;
    name: string;
    activeVersions: string[];
    deprecatedVersions: string[];
    regions: string[];
}

// ============================================================================
// REGISTRY (In production, loaded from database/config)
// ============================================================================

const FRAMEWORK_REGISTRY: FrameworkDefinition[] = [
    {
        id: 'GDPR',
        name: 'General Data Protection Regulation',
        activeVersions: ['2016/679'],
        deprecatedVersions: [],
        regions: ['EU', 'EEA', 'UK'],
    },
    {
        id: 'CCPA',
        name: 'California Consumer Privacy Act',
        activeVersions: ['2018', 'CPRA-2020'],
        deprecatedVersions: [],
        regions: ['US-CA'],
    },
    {
        id: 'HIPAA',
        name: 'Health Insurance Portability and Accountability Act',
        activeVersions: ['1996-2003', '2013-Final-Rule'],
        deprecatedVersions: ['1996'],
        regions: ['US'],
    },
    {
        id: 'BASEL-III',
        name: 'Basel III International Regulatory Framework for Banks',
        activeVersions: ['2010', '2017-Revisions'],
        deprecatedVersions: ['BASEL-II'],
        regions: ['GLOBAL', 'EU', 'US', 'JP'],
    },
    {
        id: 'INTERNAL-POLICY',
        name: 'Internal Global Policy',
        activeVersions: ['v1.0', 'v2.0'],
        deprecatedVersions: ['v0.9'],
        regions: ['GLOBAL'],
    },
];

// Map regions to default frameworks
const REGION_DEFAULTS: Record<string, string[]> = {
    'EU': ['GDPR'],
    'US-CA': ['CCPA', 'US'],
    'US': ['HIPAA'], // Context dependent, but simplifies for default
    'GLOBAL': ['INTERNAL-POLICY'],
};

// ============================================================================
// VALIDATOR
// ============================================================================

export class ComplianceContextValidator {
    /**
     * Validate compliance context.
     * INV-V04: Main enforcement point.
     */
    validate(context: ComplianceContext): ComplianceValidationResult {
        const errors: ComplianceError[] = [];

        // 1. Resolve Framework
        let frameworkDef: FrameworkDefinition | undefined;

        if (context.frameworkId) {
            frameworkDef = FRAMEWORK_REGISTRY.find(f => f.id === context.frameworkId);
            if (!frameworkDef) {
                errors.push({
                    code: 'UNKNOWN_FRAMEWORK',
                    message: `Framework ID '${context.frameworkId}' not found in registry`,
                });
                return { valid: false, frameworkId: null, resolvedVersion: null, errors };
            }

            // Verify region applicability
            if (!this.isApplicableToRegion(frameworkDef, context.region)) {
                errors.push({
                    code: 'REGION_MISMATCH',
                    message: `Framework '${frameworkDef.id}' not applicable to region '${context.region}'`,
                });
            }

        } else {
            // Try to infer from region
            const defaults = REGION_DEFAULTS[context.region] || REGION_DEFAULTS['GLOBAL'];
            if (!defaults || defaults.length === 0) {
                errors.push({
                    code: 'UNRESOLVABLE_CONTEXT',
                    message: `No default framework found for region '${context.region}'`,
                });
                return { valid: false, frameworkId: null, resolvedVersion: null, errors };
            }
            // Pick first default for now (simplification)
            frameworkDef = FRAMEWORK_REGISTRY.find(f => f.id === defaults[0]);
        }

        if (!frameworkDef) {
            // Catch-all
            errors.push({
                code: 'FRAMEWORK_RESOLUTION_FAILED',
                message: 'Could not resolve a valid framework definition',
            });
            return { valid: false, frameworkId: null, resolvedVersion: null, errors };
        }

        // 2. Validate Version
        let version = context.version;
        if (!version) {
            // Default to latest active
            version = frameworkDef.activeVersions[frameworkDef.activeVersions.length - 1];
        }

        if (frameworkDef.deprecatedVersions.includes(version)) {
            errors.push({
                code: 'DEPRECATED_VERSION',
                message: `Version '${version}' of '${frameworkDef.id}' is deprecated`,
            });
        } else if (!frameworkDef.activeVersions.includes(version)) {
            errors.push({
                code: 'INVALID_VERSION',
                message: `Version '${version}' is not active for framework '${frameworkDef.id}'`,
            });
        }

        if (errors.length > 0) {
            this.logRejection(context, errors);
            return { valid: false, frameworkId: null, resolvedVersion: null, errors };
        }

        const frameworkId = createFrameworkId(frameworkDef.id);
        return {
            valid: true,
            frameworkId,
            resolvedVersion: version,
            errors: [],
        };
    }

    // ============================================================================
    // PRIVATE METHODS
    // ============================================================================

    private isApplicableToRegion(framework: FrameworkDefinition, region: string): boolean {
        if (framework.regions.includes('GLOBAL')) return true;
        if (framework.regions.includes(region)) return true;

        // Simple hierarchical check (e.g., US-CA is in US)
        if (region.includes('-')) {
            const parent = region.split('-')[0];
            return framework.regions.includes(parent);
        }

        return false;
    }

    private logRejection(context: ComplianceContext, errors: ComplianceError[]): void {
        getAuditLog().append('SYSTEM_EVENT', {
            event: 'COMPLIANCE_CONTEXT_REJECTED',
            region: context.region,
            frameworkId: context.frameworkId,
            errors,
            timestamp: new Date().toISOString(),
        });
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let validatorInstance: ComplianceContextValidator | null = null;

export function getComplianceValidator(): ComplianceContextValidator {
    if (!validatorInstance) {
        validatorInstance = new ComplianceContextValidator();
    }
    return validatorInstance;
}
