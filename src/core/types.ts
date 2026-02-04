/**
 * Authority OS — Core Types
 * 
 * Branded types to make invalid states unrepresentable.
 * INV-F01: Type System Completeness
 */

// ============================================================================
// BRANDED TYPE UTILITIES
// ============================================================================

declare const __brand: unique symbol;
type Brand<T, B> = T & { [__brand]: B };

// ============================================================================
// CORE IDENTIFIERS (Branded)
// ============================================================================

export type DecisionId = Brand<string, 'DecisionId'>;
export type EntityId = Brand<string, 'EntityId'>;
export type IdempotencyKey = Brand<string, 'IdempotencyKey'>;
export type ModelId = Brand<string, 'ModelId'>;
export type FrameworkId = Brand<string, 'FrameworkId'>;
export type InvariantId = Brand<string, 'InvariantId'>;

// ============================================================================
// CRITICALITY & RISK LEVELS
// ============================================================================

export type Criticality = 'CONSTITUTIONAL' | 'CRITICAL' | 'HIGH' | 'MEDIUM';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

// ============================================================================
// ENFORCEMENT TYPES
// ============================================================================

export type EnforcementType =
  | 'COMPILE_TIME'
  | 'RUNTIME_SYNC'
  | 'RUNTIME_CONTINUOUS'
  | 'RUNTIME_PERIODIC'
  | 'RUNTIME_ON_DEMAND'
  | 'PERIODIC_SCAN'
  | 'PERIODIC_AUDIT'
  | 'CODE_REVIEW'
  | 'SCHEMA_VALIDATION'
  | 'CI_VALIDATION'
  | 'ARCHITECTURE_REVIEW';

// ============================================================================
// DECAY WINDOWS
// ============================================================================

export type DecayWindow =
  | 'NEVER'
  | '6_MONTHS'
  | '12_MONTHS'
  | '24_MONTHS'
  | '36_MONTHS'
  | '60_MONTHS';

export const DECAY_WINDOW_MS: Record<DecayWindow, number> = {
  'NEVER': Infinity,
  '6_MONTHS': 6 * 30 * 24 * 60 * 60 * 1000,
  '12_MONTHS': 12 * 30 * 24 * 60 * 60 * 1000,
  '24_MONTHS': 24 * 30 * 24 * 60 * 60 * 1000,
  '36_MONTHS': 36 * 30 * 24 * 60 * 60 * 1000,
  '60_MONTHS': 60 * 30 * 24 * 60 * 60 * 1000,
};

// ============================================================================
// INVARIANT DEFINITION
// ============================================================================

export interface InvariantDefinition {
  readonly id: InvariantId;
  readonly statement: string;
  readonly dependencies: readonly InvariantId[];
  readonly preconditions: readonly string[];
  readonly postconditions: readonly string[];
  readonly rollback: string;
  readonly enforcement: readonly EnforcementType[];
  readonly criticality: Criticality;
  readonly decayWindow: DecayWindow;
  readonly owner: string;
}

// ============================================================================
// INVARIANT CHECK RESULT
// ============================================================================

export interface InvariantCheckResult {
  readonly invariantId: InvariantId;
  readonly passed: boolean;
  readonly timestamp: Date;
  readonly message?: string;
  readonly blastRadius?: number;
}

// ============================================================================
// VERIFICATION GATE RESULT
// ============================================================================

export interface VerificationGateResult {
  readonly passed: boolean;
  readonly timestamp: Date;
  readonly healthScore: number;
  readonly dagAcyclic: boolean;
  readonly conflictsResolved: boolean;
  readonly enforcementCoverage: number;
  readonly rollbackCoverage: number;
  readonly decayCoverage: number;
  readonly failedInvariants: readonly InvariantId[];
  readonly criticalPathNodes: readonly InvariantId[];
}

// ============================================================================
// TRANSITION BLOCK ERROR
// ============================================================================

export class TransitionBlockedError extends Error {
  constructor(
    public readonly gateResult: VerificationGateResult,
    public readonly failedInvariants: readonly InvariantId[]
  ) {
    super(
      `Transition blocked: ${failedInvariants.length} invariant(s) failed. ` +
      `Health score: ${gateResult.healthScore}%`
    );
    this.name = 'TransitionBlockedError';
  }
}

// ============================================================================
// FACTORY FUNCTIONS (Type Guards)
// ============================================================================

export function createDecisionId(id: string): DecisionId {
  if (!id || id.trim() === '') {
    throw new Error('DecisionId cannot be empty');
  }
  return id as DecisionId;
}

export function createEntityId(id: string): EntityId {
  if (!id || id.trim() === '') {
    throw new Error('EntityId cannot be empty');
  }
  return id as EntityId;
}

export function createIdempotencyKey(key: string): IdempotencyKey {
  if (!key || key.trim() === '') {
    throw new Error('IdempotencyKey cannot be empty');
  }
  return key as IdempotencyKey;
}

export function createInvariantId(id: string): InvariantId {
  if (!id || !id.match(/^INV-[A-Z]\d{2}$/)) {
    throw new Error(`Invalid InvariantId format: ${id}. Expected INV-X00`);
  }
  return id as InvariantId;
}
