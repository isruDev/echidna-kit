// echidna-kit/core/catalog: the merged event and error-code registry.
export { registerCatalog } from './register-catalog.js';
export { hasEvent, eventEntry, codeEntry, eventNames, codeNames, resetCatalog } from './registry.js';
export { recoveryActionIds, missingRecoveryHandlers } from './recovery.js';
