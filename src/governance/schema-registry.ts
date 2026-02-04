/**
 * Authority OS — Schema Extension Governance (O4)
 * INV-O04: Schema extensions must be registered and governed
 * 
 * Logic:
 * - Registry for allowed schema extensions
 * - Validation that data does not contain ungoverned fields
 */

import { getAuditLog } from '../core/immutable-log';

// ============================================================================
// GOVERNOR
// ============================================================================

export class SchemaRegistry {
    private allowedExtensions = new Set<string>();

    constructor() {
        // Initial allowed extensions
        this.allowedExtensions.add('meta.trace_id');
        this.allowedExtensions.add('meta.client_version');
    }

    /**
     * Register a new schema extension.
     * INV-O04: Governance.
     */
    registerExtension(fieldPath: string, approvedBy: string): void {
        this.allowedExtensions.add(fieldPath);

        getAuditLog().append('SYSTEM_EVENT', {
            event: 'SCHEMA_EXTENSION_REGISTERED',
            fieldPath,
            approvedBy,
            timestamp: new Date().toISOString(),
        });
    }

    /**
     * Validate data against allowed schema + extensions.
     * Returns false if unknown fields present.
     */
    validateExtensions(data: Record<string, any>, prefix: string = ''): { valid: boolean; unknownFields: string[] } {
        const unknownFields: string[] = [];

        for (const key of Object.keys(data)) {
            const fullPath = prefix ? `${prefix}.${key}` : key;

            // Assume "core" fields are always allowed (simplification for this module)
            // In reality, this would check against a Core Schema definition too.
            // Here we check if it looks like an extension (e.g., in a metadata block)

            if (prefix.startsWith('metadata') || prefix === 'metadata') {
                if (!this.allowedExtensions.has(fullPath)) {
                    unknownFields.push(fullPath);
                }
            }

            // Recurse
            if (typeof data[key] === 'object' && data[key] !== null) {
                const result = this.validateExtensions(data[key], fullPath);
                unknownFields.push(...result.unknownFields);
            }
        }

        return {
            valid: unknownFields.length === 0,
            unknownFields,
        };
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: SchemaRegistry | null = null;

export function getSchemaRegistry(): SchemaRegistry {
    if (!instance) {
        instance = new SchemaRegistry();
    }
    return instance;
}
