/**
 * Authority OS — Sandbox Invariant Definition
 * Template for creating new invariants in the evolution sandbox.
 */

import { InvariantCheck } from '../core/types';

export const INV_NEW_TEMPLATE: InvariantCheck = {
    id: 'INV-NEW-001',
    description: 'Template for new evolutionary constraints',

    // Pre-condition: What must be true to even attempt the action?
    preCheck: (context) => {
        return true; // Implement check
    },

    // Post-condition: What must be true after the action?
    postCheck: (result) => {
        return true; // Implement check
    },

    // Rollback: How to undo/compensate if post-check fails?
    rollback: (transactionId) => {
        console.log(`[SANDBOX] Rolling back ${transactionId}`);
    }
};
