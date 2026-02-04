/**
 * Authority OS — Atomic Decision ID Generator (E1)
 * INV-E01: Decision IDs must be globally unique and generated atomically
 * 
 * Logic:
 * - Uses high-precision timestamp + node ID + sequence counter
 * - Simple mutex simulation for single-process concurrency safety
 * - (In distributed system, would use Redis/ZooKeeper/Etcd)
 */

import { DecisionId, createDecisionId } from '../core/types';

// ============================================================================
// GENERATOR
// ============================================================================

export class AtomicIdGenerator {
    private lastTimestamp: number = 0;
    private sequence: number = 0;
    private readonly nodeId: string;
    private readonly maxSequence: number = 4095; // 12 bits

    constructor(nodeId: string = '001') {
        this.nodeId = nodeId;
    }

    /**
     * Generate a unique Decision ID atomically.
     * INV-E01: Atomic Generation.
     */
    async generate(): Promise<DecisionId> {
        // Simulate async lock/coordination overhead
        // await this.acquireLock(); 

        let timestamp = Date.now();

        if (timestamp < this.lastTimestamp) {
            // Clock moved backwards - refuse to generate to preserve ordering guarantees
            throw new Error('Clock moved backwards. Refusing to generate ID.');
        }

        if (timestamp === this.lastTimestamp) {
            this.sequence = (this.sequence + 1) & this.maxSequence;
            if (this.sequence === 0) {
                // Sequence exhausted, wait for next millisecond
                await new Promise(resolve => setTimeout(resolve, 1));
                return this.generate();
            }
        } else {
            this.sequence = 0;
            this.lastTimestamp = timestamp;
        }

        // Format: DEC-{Timestamp}-{NodeId}-{Sequence}
        const idString = `DEC-${timestamp}-${this.nodeId}-${this.sequence.toString(16).padStart(3, '0')}`;

        return createDecisionId(idString);
    }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: AtomicIdGenerator | null = null;

export function getAtomicIdGenerator(): AtomicIdGenerator {
    if (!instance) {
        instance = new AtomicIdGenerator();
    }
    return instance;
}
