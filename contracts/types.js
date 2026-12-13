// Every contract typedef (spec section 4 and the catalogs of section 5).
// Sections are appended by area; nothing here has runtime code.

// ---------- IDs (contracts/ids.js) ----------

/**
 * Entity type of an ID (spec 4.1).
 *
 * @typedef {'raw_sample'|'processed_sample'|'location'|'reagent'|'equipment'|'personnel'|'protocol'|'control_stop'} EntityType
 */

/**
 * Result of classifyId.
 *
 * @typedef {object} IdClass
 * @property {EntityType} entityType - Entity type of the prefix; raw_sample when there is no known prefix.
 * @property {boolean} explicit - True when the ID starts with a known prefix or is STOP.
 * @property {boolean} valid - Prefixed IDs: matches the grammar. Other IDs: not empty.
 * @property {string|null} prefix - The matched prefix ('SMP-', 'STOP'), or null.
 */

export {};
