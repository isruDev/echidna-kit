// ID rules (spec 4.1): prefixes, entity types, the grammar of new IDs, and how any
// ID is classified. eDNALite v2 IDs are free text: they are accepted as raw_sample and
// kept verbatim (never trimmed or case-folded here). Matching is case-sensitive.

/**
 * Every entity type, in spec 4.1 order.
 *
 * @type {ReadonlyArray<import('./types.js').EntityType>}
 */
export const ENTITY_TYPES = Object.freeze([
  'raw_sample',
  'processed_sample',
  'location',
  'reagent',
  'equipment',
  'personnel',
  'protocol',
  'control_stop',
]);

/**
 * Entity type of each ID prefix (the prefix includes its dash).
 *
 * @type {Readonly<Record<string, import('./types.js').EntityType>>}
 */
export const ID_PREFIXES = Object.freeze({
  'SMP-': 'raw_sample',
  'EXT-': 'processed_sample',
  'ALQ-': 'processed_sample',
  'LOC-': 'location',
  'RGT-': 'reagent',
  'EQP-': 'equipment',
  'USR-': 'personnel',
  'SOP-': 'protocol',
});

/** The whole-value control ID (ends a batch). */
export const STOP_ID = 'STOP';

/** Longest new ID in characters; equals eDNALabel v1 MAX_ID_LENGTH so every new ID prints. */
export const MAX_ID_LENGTH = 250;

/** Grammar of a new ID: prefix, then [A-Z0-9] groups joined by '-'. */
export const PREFIXED_ID = /^(?:SMP|EXT|ALQ|LOC|RGT|EQP|USR|SOP)-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

/**
 * Tells whether text is a valid new (prefixed) ID.
 *
 * @param {string} id - Candidate ID, as typed or scanned.
 * @returns {boolean} True when it matches PREFIXED_ID and is at most MAX_ID_LENGTH long.
 * @example
 * isPrefixedId('RGT-26-KIT09'); // true
 */
export function isPrefixedId(id) {
  return id.length <= MAX_ID_LENGTH && PREFIXED_ID.test(id);
}

/**
 * Classifies any ID by its prefix.
 *
 * @param {string} id - The ID exactly as stored (never trimmed or case-folded).
 * @returns {import('./types.js').IdClass} Entity type, whether the prefix was explicit, validity.
 * @remarks An ID without a known (uppercase) prefix is a legacy eDNALite v2 sample ID:
 * raw_sample, explicit false, valid when not empty. A known prefix with a body that
 * breaks the grammar keeps its entity type and is marked invalid.
 * @example
 * classifyId('EXT-26-0041A'); // { entityType: 'processed_sample', explicit: true, valid: true, prefix: 'EXT-' }
 * classifyId('lake 1');       // { entityType: 'raw_sample', explicit: false, valid: true, prefix: null }
 */
export function classifyId(id) {
  if (id === STOP_ID) return { entityType: 'control_stop', explicit: true, valid: true, prefix: STOP_ID };
  for (const [prefix, entityType] of Object.entries(ID_PREFIXES)) {
    if (id.startsWith(prefix)) return { entityType, explicit: true, valid: isPrefixedId(id), prefix };
  }
  return { entityType: 'raw_sample', explicit: false, valid: id !== '', prefix: null };
}

/**
 * Finds IDs that differ only by letter case (the `ingest.anomaly` "case-only duplicate").
 *
 * @param {Iterable<string>} ids - IDs in input order; exact repeats are ignored.
 * @returns {string[][]} One group per case-insensitive key with 2 or more distinct IDs, first-seen order.
 * @example
 * caseOnlyDuplicates(['LO-001', 'lo-001']); // [['LO-001', 'lo-001']]
 */
export function caseOnlyDuplicates(ids) {
  const groups = new Map();
  for (const id of ids) {
    const key = id.toLowerCase();
    const group = groups.get(key) ?? [];
    if (!group.includes(id)) group.push(id);
    groups.set(key, group);
  }
  const result = [];
  for (const group of groups.values()) {
    if (group.length > 1) result.push(group);
  }
  return result;
}
