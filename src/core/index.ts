/**
 * Authority OS — Core Module Exports
 * 
 * This barrel file exports all core infrastructure:
 * - Types (INV-F01)
 * - Immutable Log (INV-F02)
 * - Identity Layer (INV-F03)
 * - Time Source (INV-F04)
 */

// Types
export * from './types';

// Immutable Log
export {
    ImmutableLog,
    DecisionLog,
    AuditLog,
    getDecisionLog,
    getAuditLog,
    verifyAllLogs,
    LogCorruptionError,
    type LogEntry,
    type LogEntryType,
    type LogVerificationResult,
    type LogQueryOptions,
} from './immutable-log';

// Identity
export {
    IdentityAuthority,
    getIdentityAuthority,
    IdentityVerificationError,
    SessionExpiredError,
    type Credential,
    type CredentialType,
    type Role,
    type Permission,
    type VerificationResult,
    type Session,
    type IdentityConfig,
} from './identity';

// Time Source
export {
    TimeSourceHandler,
    getTimeSource,
    createVerifiedTimestamp,
    compareTimestamps,
    TimeSyncError,
    TimestampDriftError,
    type TimeSource,
    type SyncResult,
    type TimeValidation,
    type TimeConfig,
} from './time-source';
